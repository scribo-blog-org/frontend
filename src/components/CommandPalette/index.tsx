'use client';

import {
    useCallback,
    useContext,
    useEffect,
    useId,
    useMemo,
    useRef,
    useState,
} from 'react';
import { createPortal } from 'react-dom';
import { usePathname } from 'next/navigation';
import { useNavigate } from '@/navigation';

import { AppContext } from '@/providers/AppProviders';
import { isAdminRole } from '../AccountMenu/getAccountMenuBody';
import { useOpenPostComposer } from '../PostComposerModal';
import UserAvatar from '../UserBadge/UserAvatar';
import ActionButton from '../Ui/ActionButton';
import IconButton from '../Ui/IconButton';
import { useLayer } from '../Ui/layers';
import { lockPageScroll, unlockPageScroll } from '../Ui/scrollLock';
import { useOverlayPresence } from '../Ui/useOverlayEnter';

import AutoHeight from './AutoHeight';
import ShortcutHint, { useIsMac } from './ShortcutHint';
import {
    closeCommandPalette,
    openCommandPalette,
    toggleCommandPalette,
    useCommandPaletteOpen,
} from './store';
import { useQuickSearch } from './useQuickSearch';
import { useRecentSearches } from './useRecentSearches';

import SearchIcon from '../../assets/svg/search.svg';
import PlusIcon from '../../assets/svg/plus-icon.svg';
import SettingsIcon from '../../assets/svg/settings.svg';
import NotificationIcon from '../../assets/svg/notification.svg';
import MessageIcon from '../../assets/svg/message.svg';
import DashboardIcon from '../../assets/svg/dashboard.svg';
import HomeIcon from '../../assets/svg/home-icon.svg';
import LoginIcon from '../../assets/svg/login.svg';
import ClockIcon from '../../assets/svg/clock.svg';
import PostIcon from '../../assets/svg/post.svg';
import TagIcon from '../../assets/svg/tag.svg';
import CrossIcon from '../../assets/svg/cross-icon.svg';
import Verified from '../../assets/svg/verified.svg';
import CodeIcon from '../../assets/svg/code-block.svg';
import SwatchesIcon from '../../assets/svg/swatches.svg';

import './CommandPalette.scss';

export { openCommandPalette, closeCommandPalette } from './store';

const PORTAL_ROOT = 'app-layout';
const PEOPLE_LIMIT = 4;
const POSTS_LIMIT = 4;
const TAGS_LIMIT = 4;
const RECENT_LIMIT = 5;

type SectionKey = 'recent' | 'people' | 'tags' | 'posts' | 'actions';

type PaletteItem = {
    id: string;
    section: SectionKey;
    label: React.ReactNode;
    meta?: React.ReactNode;
    icon: React.ReactNode;
    run: () => void;
    onRemove?: () => void;
};

type Action = {
    id: string;
    label: string;
    keywords: string;
    icon: any;
    run: () => void;
    primary?: boolean;
};

const SECTION_TITLES: Record<SectionKey, string> = {
    recent: 'Recent searches',
    people: 'People',
    tags: 'Tags',
    posts: 'Posts',
    actions: 'Go to',
};

const SECTION_ORDER: SectionKey[] = [
    'recent',
    'people',
    'tags',
    'posts',
    'actions',
];

const isEditable = (target: EventTarget | null) => {
    const element = target as HTMLElement | null;

    if (!element || typeof element.closest !== 'function') {
        return false;
    }

    return Boolean(
        element.closest(
            'input, textarea, select, [contenteditable=""], [contenteditable="true"]',
        ),
    );
};

const matchesAction = (action: Action, query: string) => {
    const needle = query.toLowerCase();
    const label = action.label.toLowerCase();

    return (
        label.startsWith(needle) ||
        `${label} ${action.keywords}`
            .split(/\s+/)
            .some((word) => word.startsWith(needle))
    );
};

const postText = (post: any) =>
    String(post?.snippet || post?.excerpt || '').trim() || 'Post';

/**
 * Quick search and command panel in one window (Cmd/Ctrl + K, Cmd/Ctrl + F
 * outside of text fields). Mounted once in the app chrome.
 */
export default function CommandPalette() {
    const open = useCommandPaletteOpen();
    const pathname = usePathname() || '';
    const isMac = useIsMac();
    const { mounted, visible } = useOverlayPresence(open);
    const zIndex = useLayer(open, closeCommandPalette);

    // Global shortcuts. Cmd/Ctrl + F is left to the browser while typing and
    // in the messenger, where native find-in-page is what people expect.
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.defaultPrevented || event.isComposing) {
                return;
            }

            const mod = isMac ? event.metaKey : event.ctrlKey;

            if (!mod || event.altKey || event.shiftKey) {
                return;
            }

            if (event.code === 'KeyK') {
                event.preventDefault();
                toggleCommandPalette();
                return;
            }

            if (
                event.code === 'KeyF' &&
                !isEditable(event.target) &&
                !pathname.startsWith('/messages')
            ) {
                event.preventDefault();
                openCommandPalette();
            }
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isMac, pathname]);

    useEffect(() => {
        closeCommandPalette();
    }, [pathname]);

    useEffect(() => {
        if (!open) {
            return;
        }

        lockPageScroll();
        const previous = document.activeElement as HTMLElement | null;

        return () => {
            unlockPageScroll();
            previous?.focus?.({ preventScroll: true });
        };
    }, [open]);

    if (!mounted || typeof document === 'undefined') {
        return null;
    }

    const root = document.getElementById(PORTAL_ROOT) ?? document.body;

    return createPortal(
        <div
            className={`command_palette${visible ? ' command_palette_visible' : ''}`}
            style={{ zIndex }}
        >
            <button
                type="button"
                tabIndex={-1}
                aria-hidden="true"
                className="command_palette_backdrop"
                onClick={closeCommandPalette}
            />
            <PaletteWindow active={open} />
        </div>,
        root,
    );
}

function PaletteWindow({ active }: { active: boolean }) {
    const { profile } = useContext(AppContext);
    const navigate = useNavigate();
    const openComposer = useOpenPostComposer();
    const recent = useRecentSearches();
    const [value, setValue] = useState('');
    const [highlightState, setHighlightState] = useState({ key: '', index: 0 });
    const inputRef = useRef<HTMLInputElement | null>(null);
    const listRef = useRef<HTMLDivElement | null>(null);
    const listId = useId();

    const query = value.trim();
    const isTagQuery = query.startsWith('#');
    const results = useQuickSearch(value, { hashtags: isTagQuery });
    const stale = results.loading && results.query !== '';
    const pending = results.loading || results.query !== query;

    useEffect(() => {
        if (active) {
            inputRef.current?.focus({ preventScroll: true });
        }
    }, [active]);

    const go = useCallback(
        (href: string) => {
            closeCommandPalette();
            navigate(href);
        },
        [navigate],
    );

    const canCreate = Boolean(profile?.permissions?.includes('create_post'));
    const isAdmin = isAdminRole(profile?.role);

    const actions = useMemo<Action[]>(() => {
        const list: Action[] = [];

        if (canCreate) {
            list.push({
                id: 'create',
                label: 'Create post',
                keywords: 'new write compose publish',
                icon: PlusIcon,
                primary: true,
                run: () => {
                    closeCommandPalette();
                    openComposer();
                },
            });
        }

        if (profile) {
            list.push(
                {
                    id: 'messages',
                    label: 'Messages',
                    keywords: 'chat dm inbox',
                    icon: MessageIcon,
                    run: () => go('/messages'),
                },
                {
                    id: 'notifications',
                    label: 'Notifications',
                    keywords: 'alerts activity',
                    icon: NotificationIcon,
                    run: () => go('/notifications'),
                },
                {
                    id: 'settings',
                    label: 'Settings',
                    keywords: 'preferences account profile theme',
                    icon: SettingsIcon,
                    primary: true,
                    run: () => go('/settings'),
                },
            );
        } else {
            list.push(
                {
                    id: 'home',
                    label: 'Home',
                    keywords: 'feed main',
                    icon: HomeIcon,
                    primary: true,
                    run: () => go('/'),
                },
                {
                    id: 'login',
                    label: 'Log in',
                    keywords: 'sign in account',
                    icon: LoginIcon,
                    primary: true,
                    run: () => go('/auth/login'),
                },
            );
        }

        if (isAdmin) {
            list.push({
                id: 'admin',
                label: 'Admin panel',
                keywords: 'dashboard moderation',
                icon: DashboardIcon,
                run: () => go('/admin-panel?tab=dashboard'),
            });
        }

        // Former footer links: there is no footer, so they live here too.
        list.push(
            {
                id: 'api',
                label: 'API',
                keywords: 'docs swagger developers endpoints',
                icon: CodeIcon,
                run: () => go('/api-docs'),
            },
            {
                id: 'design-system',
                label: 'Design system',
                keywords: 'tokens components colors ui',
                icon: SwatchesIcon,
                run: () => go('/design-system'),
            },
        );

        return list;
    }, [canCreate, isAdmin, profile, go, openComposer]);

    const items = useMemo<PaletteItem[]>(() => {
        const list: PaletteItem[] = [];
        const actionItem = (action: Action): PaletteItem => {
            const Icon = action.icon;

            return {
                id: `action-${action.id}`,
                section: 'actions',
                label: action.label,
                icon: <Icon className="command_palette_icon" />,
                run: action.run,
            };
        };

        if (!query) {
            recent.items.slice(0, RECENT_LIMIT).forEach((item) =>
                list.push({
                    id: `recent-${item}`,
                    section: 'recent',
                    label: item,
                    icon: <ClockIcon className="command_palette_icon" />,
                    // Rows keep focus in the input (mousedown is prevented).
                    run: () => setValue(item),
                    onRemove: () => recent.remove(item),
                }),
            );
            actions.forEach((action) => list.push(actionItem(action)));
            return list;
        }

        const searched = results.query;
        const remember = () => recent.remember(searched || query);

        results.users.slice(0, PEOPLE_LIMIT).forEach((user: any) =>
            list.push({
                id: `user-${user._id}`,
                section: 'people',
                label: (
                    <span className="command_palette_person">
                        {user.nick_name}
                        {user.is_verified ? (
                            <Verified className="command_palette_verified verified-icon" />
                        ) : null}
                    </span>
                ),
                meta: user.description || null,
                icon: <UserAvatar data={user} size={24} />,
                run: () => {
                    remember();
                    go(`/users/${user.nick_name}`);
                },
            }),
        );

        results.tags.slice(0, TAGS_LIMIT).forEach((tag: string) =>
            list.push({
                id: `tag-${tag}`,
                section: 'tags',
                label: <span className="command_palette_tag">{tag}</span>,
                icon: <TagIcon className="command_palette_icon" />,
                run: () => {
                    recent.remember(tag);
                    go(`/search?q=${encodeURIComponent(tag)}`);
                },
            }),
        );

        results.posts.slice(0, POSTS_LIMIT).forEach((post: any) =>
            list.push({
                id: `post-${post._id}`,
                section: 'posts',
                label: postText(post),
                meta: post.author?.nick_name || null,
                icon: <PostIcon className="command_palette_icon" />,
                run: () => {
                    remember();
                    go(`/posts/${post._id}`);
                },
            }),
        );

        const matched = actions.filter((action) =>
            matchesAction(action, query),
        );
        (matched.length
            ? matched
            : actions.filter((action) => action.primary)
        ).forEach((action) => list.push(actionItem(action)));

        if (query.length >= 2) {
            list.push({
                id: 'all-results',
                section: 'actions',
                label: `All results for «${query}»`,
                icon: <SearchIcon className="command_palette_icon" />,
                run: () => {
                    recent.remember(query);
                    go(`/search?q=${encodeURIComponent(query)}`);
                },
            });
        }

        return list;
    }, [query, results, actions, recent, go]);

    const sections = useMemo(() => {
        let index = 0;

        return SECTION_ORDER.map((key) => {
            const sectionItems = items
                .filter((item) => item.section === key)
                .map((item) => ({ item, index: index++ }));

            return { key, items: sectionItems };
        }).filter((section) => section.items.length);
    }, [items]);

    // The highlight goes back to the first row whenever the query or its
    // results change.
    const highlightKey = `${query}\n${results.query}`;
    const highlight =
        highlightState.key === highlightKey ? highlightState.index : 0;
    const setHighlight = (index: number) =>
        setHighlightState({ key: highlightKey, index });

    const current = Math.min(highlight, Math.max(items.length - 1, 0));
    const activeItem = items[current];

    useEffect(() => {
        if (!activeItem) {
            return;
        }

        listRef.current
            ?.querySelector<HTMLElement>(`[data-index="${current}"]`)
            ?.scrollIntoView({ block: 'nearest' });
    }, [current, activeItem]);

    const move = (delta: number) => {
        if (!items.length) {
            return;
        }

        setHighlight((current + delta + items.length) % items.length);
    };

    const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
        if (event.nativeEvent.isComposing) {
            return;
        }

        if (
            event.key === 'ArrowDown' ||
            (event.key === 'Tab' && !event.shiftKey)
        ) {
            event.preventDefault();
            move(1);
        } else if (
            event.key === 'ArrowUp' ||
            (event.key === 'Tab' && event.shiftKey)
        ) {
            event.preventDefault();
            move(-1);
        } else if (event.key === 'Enter') {
            event.preventDefault();
            activeItem?.run();
        }
    };

    const noMatches =
        query.length >= 2 &&
        !pending &&
        !results.users.length &&
        !results.posts.length &&
        !results.tags.length;

    return (
        <div
            className="command_palette_window"
            role="dialog"
            aria-modal="true"
            aria-label="Quick search"
        >
            <div className="command_palette_field">
                <SearchIcon className="command_palette_field_icon" />
                <input
                    ref={inputRef}
                    className="command_palette_input"
                    type="text"
                    value={value}
                    placeholder="Search people, posts or actions"
                    maxLength={80}
                    autoComplete="off"
                    spellCheck={false}
                    role="combobox"
                    aria-expanded="true"
                    aria-controls={listId}
                    aria-autocomplete="list"
                    aria-activedescendant={
                        activeItem ? `${listId}-${current}` : undefined
                    }
                    onChange={(event) => setValue(event.target.value)}
                    onKeyDown={handleKeyDown}
                />
                <ShortcutHint
                    label="Esc"
                    onClick={closeCommandPalette}
                    title="Close"
                />
                <span
                    className={`command_palette_progress${
                        results.loading
                            ? ' command_palette_progress_active'
                            : ''
                    }`}
                    aria-hidden="true"
                />
            </div>

            <AutoHeight
                className="command_palette_body"
                id={listId}
                role="listbox"
                aria-label="Results"
            >
                <div
                    ref={listRef}
                    className={`command_palette_list${
                        stale ? ' command_palette_list_stale' : ''
                    }`}
                >
                    {noMatches ? (
                        <p className="command_palette_empty">
                            No people or posts match «{query}».
                        </p>
                    ) : null}
                    {sections.map((section) => (
                        <div
                            key={section.key}
                            className="command_palette_section"
                            role="group"
                            aria-label={SECTION_TITLES[section.key]}
                        >
                            <p
                                className="command_palette_section_title"
                                aria-hidden="true"
                                onMouseDown={(event) => event.preventDefault()}
                            >
                                {SECTION_TITLES[section.key]}
                                {section.key === 'recent' ? (
                                    <ActionButton
                                        variant="quiet"
                                        size="sm"
                                        className="command_palette_section_action"
                                        onClick={() => recent.clear()}
                                    >
                                        Clear
                                    </ActionButton>
                                ) : null}
                            </p>
                            {section.items.map(({ item, index }) => (
                                <div
                                    key={item.id}
                                    id={`${listId}-${index}`}
                                    data-index={index}
                                    role="option"
                                    aria-selected={index === current}
                                    className={`command_palette_item${
                                        index === current
                                            ? ' command_palette_item_active'
                                            : ''
                                    }`}
                                    onMouseMove={() => {
                                        if (index !== current) {
                                            setHighlight(index);
                                        }
                                    }}
                                    onMouseDown={(event) =>
                                        event.preventDefault()
                                    }
                                    onClick={() => item.run()}
                                >
                                    <span className="command_palette_item_lead">
                                        {item.icon}
                                    </span>
                                    <span className="command_palette_item_copy">
                                        <span className="command_palette_item_label">
                                            {item.label}
                                        </span>
                                        {item.meta ? (
                                            <span className="command_palette_item_meta">
                                                {item.meta}
                                            </span>
                                        ) : null}
                                    </span>
                                    {item.onRemove ? (
                                        <IconButton
                                            size="sm"
                                            tabIndex={-1}
                                            className="command_palette_item_remove"
                                            label="Remove from recent searches"
                                            onClick={(event) => {
                                                event.stopPropagation();
                                                item.onRemove?.();
                                            }}
                                        >
                                            <CrossIcon aria-hidden="true" />
                                        </IconButton>
                                    ) : null}
                                    <span
                                        className="command_palette_item_enter"
                                        aria-hidden="true"
                                    >
                                        Enter
                                    </span>
                                </div>
                            ))}
                        </div>
                    ))}
                </div>
            </AutoHeight>
        </div>
    );
}
