'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
    FloatingPortal,
    autoUpdate,
    flip,
    offset,
    shift,
    useFloating,
} from '@floating-ui/react';

import { useOverlayPresence } from '../../components/Ui/useOverlayEnter';
import { useLayer } from '../../components/Ui/layers';
import UserAvatar from '../../components/UserBadge/UserAvatar';
import { getMessageReceipts } from '../../api/chat.api';
import { CHAT_REACTIONS } from './messageActions';

import TickDoubleIcon from '../../assets/svg/tick-double.svg';
import LikeIcon from '../../assets/svg/like-outline.svg';
import ChevronRightIcon from '../../assets/svg/chevron-right.svg';
import ChevronLeftIcon from '../../assets/svg/chevron-left.svg';

import '../../components/Ui/Popup/Popup.scss';

const PORTAL_ROOT = 'app-layout';
const MENU_GAP = 8;
const VIEWPORT_PAD = 12;

const estimateMenuHeight = (count: number) => {
    if (!count) {
        return 0;
    }

    return 10 + count * 34 + Math.max(0, count - 1) * 2;
};

const placeTouchMenu = (anchor: any, menuWidth: number, menuHeight: number) => {
    const overflow =
        anchor.top +
        anchor.height +
        MENU_GAP +
        menuHeight +
        VIEWPORT_PAD -
        window.innerHeight;
    const maxShift = Math.max(
        0,
        anchor.top + anchor.height - 72 - VIEWPORT_PAD,
    );
    const lift = Math.max(0, Math.min(overflow, maxShift));
    const rawLeft = anchor.own
        ? anchor.left + anchor.width - menuWidth
        : anchor.left;
    const left = Math.max(
        VIEWPORT_PAD,
        Math.min(rawLeft, window.innerWidth - VIEWPORT_PAD - menuWidth),
    );

    return {
        lift,
        left,
        // A menu under your own message hangs from its right edge, so when
        // it changes width (opening a level) it grows and shrinks leftwards
        // instead of jumping and then sliding.
        right: anchor.own ? window.innerWidth - left - menuWidth : null,
        top: anchor.top + anchor.height - lift + MENU_GAP,
    };
};

const DAY_MS = 86_400_000;

// "today at 21:58", "yesterday at 9:05", "3 Dec at 18:40".
const formatWhen = (value: any) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        return '';
    }

    const time = date.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
    });
    const days = Math.round(
        (new Date().setHours(0, 0, 0, 0) -
            new Date(date).setHours(0, 0, 0, 0)) /
            DAY_MS,
    );

    if (days === 0) {
        return `today at ${time}`;
    }
    if (days === 1) {
        return `yesterday at ${time}`;
    }

    const day = date.toLocaleDateString([], {
        day: 'numeric',
        month: 'short',
        ...(date.getFullYear() !== new Date().getFullYear()
            ? { year: 'numeric' }
            : {}),
    });
    return `${day} at ${time}`;
};

const plural = (count: number, word: string) =>
    `${count} ${word}${count === 1 ? '' : 's'}`;

// Everyone who read or reacted, one row each: a reaction (with its time)
// wins over the plain read time.
const receiptPeople = (receipts: any) => {
    const people = new Map<string, any>();

    for (const read of receipts?.reads || []) {
        people.set(String(read.user?._id), {
            user: read.user,
            at: read.read_at,
        });
    }
    for (const reaction of receipts?.reactions || []) {
        people.set(String(reaction.user?._id), {
            user: reaction.user,
            at: reaction.created_at,
            emoji: reaction.emoji,
        });
    }

    return [...people.values()].sort((a, b) => {
        if (Boolean(a.emoji) !== Boolean(b.emoji)) {
            return a.emoji ? -1 : 1;
        }
        return new Date(b.at).getTime() - new Date(a.at).getTime();
    });
};

// The tap that closes the menu must not also press whatever lies under it:
// the menu is gone by the time that tap's click arrives.
const swallowNextClick = () => {
    const stop = (event: Event) => {
        event.preventDefault();
        event.stopPropagation();
        window.removeEventListener('click', stop, true);
    };
    window.addEventListener('click', stop, true);
    window.setTimeout(
        () => window.removeEventListener('click', stop, true),
        600,
    );
};

const MessageContextMenu = ({
    x,
    y,
    items,
    onClose,
    source = 'mouse',
    messageId,
    anchor,
    visible = false,
    closing = false,
    dropped = false,
    selecting = false,
    message = null,
    groupChat = false,
    profileId = null,
    onReact,
}: any) => {
    const reactions = message?.reactions || [];
    const myReaction = reactions.find(
        (item: any) => String(item.user_id) === String(profileId),
    );
    const wantsReceipts =
        Boolean(message) &&
        !String(message._id).startsWith('pending-') &&
        ((message.is_own && (groupChat || message.status === 'read')) ||
            (groupChat && reactions.length > 0));
    const [receipts, setReceipts] = useState<any>(null);
    const [depth, setDepth] = useState(0);
    const [peopleOpen, setPeopleOpen] = useState(false);
    const [box, setBox] = useState<any>(null);
    const panelsRef = useRef<any[]>([]);
    // The portal mounts its content a beat late, so measuring waits for the
    // panel nodes to arrive.
    const [panelsMounted, setPanelsMounted] = useState(0);
    const setPanel = (index: number) => (node: any) => {
        if (node && panelsRef.current[index] !== node) {
            panelsRef.current[index] = node;
            setPanelsMounted((count) => count + 1);
        }
    };

    useEffect(() => {
        if (!wantsReceipts) {
            return;
        }

        let live = true;
        void getMessageReceipts(message._id).then((result: any) => {
            if (live && result?.status) {
                setReceipts(result.data);
            }
        });

        return () => {
            live = false;
        };
        // Loaded once per menu: the slot remounts it for every message.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useLayoutEffect(() => {
        const node = panelsRef.current[depth];
        if (!node) {
            return;
        }

        const measure = () =>
            setBox((current: any) =>
                current?.height === node.offsetHeight &&
                current?.width === node.offsetWidth
                    ? current
                    : { height: node.offsetHeight, width: node.offsetWidth },
            );
        measure();

        const observer = new ResizeObserver(measure);
        observer.observe(node);
        return () => observer.disconnect();
    }, [depth, peopleOpen, panelsMounted]);

    const openPeople = () => {
        setPeopleOpen(true);
        requestAnimationFrame(() => requestAnimationFrame(() => setDepth(1)));
    };

    const openedAtRef = useRef(Date.now());
    const [bubbleHtml, setBubbleHtml] = useState('');
    const [touchPlace, setTouchPlace] = useState<any>(null);
    const isTouch = source === 'touch' && anchor;
    const anchored = Boolean(anchor);

    useLayer(!closing, onClose);

    useLayoutEffect(() => {
        openedAtRef.current = Date.now();
    }, [messageId]);

    const virtualAnchor = useMemo(
        () => ({
            getBoundingClientRect: () => ({
                x,
                y,
                top: y,
                left: x,
                bottom: y,
                right: x,
                width: 0,
                height: 0,
            }),
        }),
        [x, y],
    );

    const { refs, floatingStyles } = useFloating({
        open: true,
        placement: 'bottom-start',
        strategy: 'fixed',
        middleware: [offset(4), flip(), shift({ padding: 8 })],
        whileElementsMounted: autoUpdate,
    });

    useEffect(() => {
        if (anchored) {
            return;
        }

        refs.setPositionReference(virtualAnchor);
    }, [refs, virtualAnchor, anchored]);

    useLayoutEffect(() => {
        if (!anchor || !messageId) {
            return;
        }

        const article = document.getElementById(`message_${messageId}`);
        const bubble = article?.querySelector('.messages_bubble');
        if (bubble) {
            setBubbleHtml(bubble.outerHTML);
        }

        if (!anchored) {
            return;
        }

        const menuEl = refs.floating.current as HTMLElement | null;
        const place = () => {
            const stackEl = menuEl?.querySelector('.popup_menu_stack') as
                HTMLElement | null | undefined;
            // The stack animates to its new size, so place the menu by the
            // size it is heading to, not the one it has mid-way.
            const width =
                menuEl && stackEl && box
                    ? menuEl.offsetWidth - stackEl.offsetWidth + box.width
                    : menuEl?.offsetWidth;
            const height =
                menuEl && stackEl && box
                    ? menuEl.offsetHeight - stackEl.offsetHeight + box.height
                    : menuEl?.offsetHeight;
            const next = placeTouchMenu(
                anchor,
                width || 260,
                height || estimateMenuHeight(items.length + 2),
            );
            setTouchPlace((current: any) => {
                // Once open, the menu only ever rises (to fit a taller level),
                // never drops back: a shorter level just ends higher.
                if (current && next.lift < current.lift) {
                    next.top += next.lift - current.lift;
                    next.lift = current.lift;
                }

                if (
                    current &&
                    Math.abs(current.lift - next.lift) < 0.5 &&
                    Math.abs(current.left - next.left) < 0.5 &&
                    Math.abs((current.right ?? 0) - (next.right ?? 0)) < 0.5 &&
                    Math.abs(current.top - next.top) < 0.5
                ) {
                    return current;
                }

                return next;
            });
        };
        place();

        // The menu grows after it opens (read receipts arrive, a level
        // opens): keep it inside the screen as it does.
        if (!menuEl) {
            return;
        }
        const observer = new ResizeObserver(place);
        observer.observe(menuEl);
        return () => observer.disconnect();
    }, [anchored, anchor, messageId, items.length, refs, box, panelsMounted]);

    const touchLayout = anchored
        ? touchPlace ||
          placeTouchMenu(anchor, 260, estimateMenuHeight(items.length + 2))
        : null;

    // Entering select mode swaps the composer for the selection bar, which
    // moves the list a few pixels. The copy therefore glides to where the
    // original is right now (re-read every frame), not to where it was when
    // the menu opened, so the hand-over doesn't drop.
    const liftRef = useRef<HTMLDivElement | null>(null);
    const liftTop = anchor ? anchor.top - (touchLayout?.lift || 0) : 0;
    useLayoutEffect(() => {
        const el = liftRef.current;

        if (!closing || !selecting || !el || !messageId) {
            return;
        }

        const startedAt = performance.now();
        let frame = 0;
        const tick = (now: number) => {
            const bubble = document
                .getElementById(`message_${messageId}`)
                ?.querySelector('.messages_bubble');

            if (bubble) {
                const progress = Math.min(1, (now - startedAt) / 280);
                const eased = 1 - Math.pow(1 - progress, 4);
                el.style.transform = `translateY(${
                    (bubble.getBoundingClientRect().top - liftTop) * eased
                }px)`;
            }

            frame = requestAnimationFrame(tick);
        };
        tick(startedAt);

        return () => cancelAnimationFrame(frame);
    }, [closing, selecting, messageId, liftTop]);

    useEffect(() => {
        const onPointerDown = (event: any) => {
            if (isTouch && Date.now() - openedAtRef.current < 450) {
                return;
            }

            if (
                event.pointerType === 'mouse' &&
                event.sourceCapabilities?.firesTouchEvents
            ) {
                return;
            }

            if (event.target.closest('.popup_menu, .messages_menu_lift')) {
                return;
            }

            if (
                !isTouch &&
                event.target.closest('.messages_text, .messages_bubble')
            ) {
                return;
            }

            swallowNextClick();
            onClose();
        };

        // A long press may still grow into the system text selection after
        // the menu is up; on phones nothing should be selected meanwhile.
        const onSelectionChange = () => {
            if (!isTouch) {
                return;
            }
            const active = document.activeElement as HTMLElement | null;
            if (active?.closest('input, textarea, [contenteditable="true"]')) {
                return;
            }
            const selection = window.getSelection();
            if (selection && !selection.isCollapsed) {
                selection.removeAllRanges();
            }
        };

        window.addEventListener('pointerdown', onPointerDown, true);
        document.addEventListener('selectionchange', onSelectionChange);

        return () => {
            window.removeEventListener('pointerdown', onPointerDown, true);
            document.removeEventListener('selectionchange', onSelectionChange);
        };
    }, [onClose, isTouch]);

    const portalRoot =
        typeof document === 'undefined'
            ? null
            : document.getElementById(PORTAL_ROOT);

    if (!items.length) {
        return null;
    }

    const panelStyle = (index: number) => ({
        // Levels slide like a drawer, never fade; the stack clips the one
        // that is off to the side.
        transform: `translateX(calc(${index - depth} * var(--popup-level-shift)))`,
    });

    const people = receiptPeople(receipts);
    const reads = receipts?.reads || [];
    const reactionCount = receipts?.reactions?.length || 0;
    let footer: any = null;

    if (message && !groupChat && message.is_own && message.status === 'read') {
        footer = (
            <>
                <div className="popup_menu_separator" role="separator" />
                <div className="messages_menu_receipt">
                    <TickDoubleIcon />
                    <span>
                        {reads[0]
                            ? `Read ${formatWhen(reads[0].read_at)}`
                            : 'Read'}
                    </span>
                </div>
            </>
        );
    } else if (groupChat && people.length) {
        const label = [
            reads.length ? `${reads.length} read` : '',
            reactionCount ? plural(reactionCount, 'reaction') : '',
        ]
            .filter(Boolean)
            .join(' · ');
        footer = (
            <>
                <div className="popup_menu_separator" role="separator" />
                <button
                    type="button"
                    className="popup_menu_item popup_menu_item_flyout messages_menu_receipt_button app-transition"
                    onClick={openPeople}
                >
                    {reads.length ? <TickDoubleIcon /> : <LikeIcon />}
                    <p className="popup_menu_item_title">{label}</p>
                    <ChevronRightIcon className="popup_menu_item_chevron" />
                </button>
            </>
        );
    }

    const menu = (
        <div
            ref={refs.setFloating}
            className="popup_menu"
            style={
                touchLayout
                    ? {
                          top: touchLayout.top,
                          ...(touchLayout.right != null
                              ? { left: 'auto', right: touchLayout.right }
                              : { left: touchLayout.left }),
                          transform: 'none',
                          ['--lift-from' as any]: `${touchLayout.lift}px`,
                      }
                    : floatingStyles
            }
            data-popup-placement="bottom-start"
        >
            <div
                className={`popup_menu_surface overlay_surface${
                    visible ? ' popup_menu_surface_visible' : ''
                }`}
            >
                <div
                    className="popup_menu_stack"
                    style={
                        box == null
                            ? undefined
                            : { height: box.height, width: box.width }
                    }
                >
                    <div
                        ref={setPanel(0)}
                        className="popup_menu_panel"
                        style={panelStyle(0)}
                        aria-hidden={depth !== 0}
                        inert={depth !== 0}
                    >
                        {message && onReact ? (
                            <>
                                <div className="messages_menu_reactions">
                                    {CHAT_REACTIONS.map((emoji: string) => (
                                        <button
                                            key={emoji}
                                            type="button"
                                            className={`messages_menu_reaction app-transition${
                                                myReaction?.emoji === emoji
                                                    ? ' messages_menu_reaction_mine'
                                                    : ''
                                            }`}
                                            aria-label={`React ${emoji}`}
                                            onClick={() => {
                                                onReact(message, emoji);
                                                onClose();
                                            }}
                                        >
                                            {emoji}
                                        </button>
                                    ))}
                                </div>
                                <div
                                    className="popup_menu_separator"
                                    role="separator"
                                />
                            </>
                        ) : null}
                        <div className="popup_menu_section">
                            {items.map((item: any) => {
                                const Icon = item.icon;

                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        disabled={item.disabled}
                                        className={`popup_menu_item app-transition${
                                            item.type === 'danger'
                                                ? ' popup_menu_item_danger'
                                                : ''
                                        }`}
                                        onClick={() => {
                                            if (item.disabled) {
                                                return;
                                            }

                                            item.onClick?.();
                                            onClose();
                                        }}
                                    >
                                        <Icon />
                                        <p className="popup_menu_item_title">
                                            {item.title}
                                        </p>
                                    </button>
                                );
                            })}
                        </div>
                        {footer}
                    </div>
                    {peopleOpen ? (
                        <div
                            ref={setPanel(1)}
                            className="popup_menu_panel"
                            style={panelStyle(1)}
                            aria-hidden={depth !== 1}
                            inert={depth !== 1}
                        >
                            <button
                                type="button"
                                className="popup_menu_item popup_menu_back app-transition"
                                onClick={() => setDepth(0)}
                            >
                                <ChevronLeftIcon className="popup_menu_item_chevron" />
                                <p className="popup_menu_item_title">Back</p>
                            </button>
                            <div
                                className="popup_menu_separator"
                                role="separator"
                            />
                            <div className="messages_menu_people">
                                {people.map((person: any) => (
                                    <div
                                        key={String(person.user?._id)}
                                        className="messages_menu_person"
                                    >
                                        <UserAvatar
                                            data={person.user}
                                            size={28}
                                        />
                                        <div className="messages_menu_person_text">
                                            <span className="messages_menu_person_name">
                                                {person.user?.nick_name ||
                                                    'User'}
                                            </span>
                                            <span className="messages_menu_person_when">
                                                {person.emoji ? (
                                                    <LikeIcon />
                                                ) : (
                                                    <TickDoubleIcon />
                                                )}
                                                {formatWhen(person.at)}
                                            </span>
                                        </div>
                                        {person.emoji ? (
                                            <span className="messages_menu_person_emoji">
                                                {person.emoji}
                                            </span>
                                        ) : null}
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : null}
                </div>
            </div>
        </div>
    );

    return (
        <FloatingPortal root={portalRoot || undefined}>
            <div
                className={`messages_menu_layer${
                    anchored ? ' messages_menu_layer_touch' : ''
                }`}
            >
                <button
                    type="button"
                    className={`messages_menu_scrim${
                        visible ? ' messages_menu_scrim_visible' : ''
                    }`}
                    aria-label="Close message menu"
                    onClick={() => {
                        if (isTouch && Date.now() - openedAtRef.current < 450) {
                            return;
                        }

                        onClose();
                    }}
                />
                {anchor && bubbleHtml ? (
                    <div
                        ref={liftRef}
                        className={`messages_menu_lift messages_item${
                            anchor.own ? ' messages_item_own' : ''
                        }${
                            isTouch ? '' : ' messages_item_menu_target'
                        }${closing ? ' messages_menu_lift_closing' : ''}${
                            closing && selecting
                                ? ' messages_menu_lift_selecting'
                                : ''
                        }${dropped ? ' messages_menu_lift_dropped' : ''}`}
                        style={{
                            // Choosing "Select" shifts incoming bubbles right
                            // to make room for the check circle; the copy
                            // glides along so it never covers that circle.
                            ['--select-shift' as any]:
                                closing && selecting && !anchor.own
                                    ? '32px'
                                    : '0px',
                            // Closing slides the copy back down by the same
                            // lift it rose by, then the original shows again.
                            top: anchor.top - (touchLayout?.lift || 0),
                            left: anchor.left,
                            width: anchor.width,
                            ['--lift-from' as any]: `${touchLayout?.lift || 0}px`,
                        }}
                        dangerouslySetInnerHTML={{ __html: bubbleHtml }}
                    />
                ) : null}
                {menu}
            </div>
        </FloatingPortal>
    );
};

export default function MessageContextMenuSlot({
    menu,
    onClose,
    isLeaving,
    selecting,
    groupChat,
    profileId,
    onReact,
}: any) {
    const { mounted, visible } = useOverlayPresence(Boolean(menu));
    const retainedRef = useRef<any>(menu);

    if (menu) {
        retainedRef.current = menu;
    }

    if (!mounted || !retainedRef.current) {
        return null;
    }

    const current = retainedRef.current;

    return (
        <MessageContextMenu
            // A fresh menu (receipts, level) for every message.
            key={String(current.messageId)}
            message={current.message}
            groupChat={Boolean(groupChat)}
            profileId={profileId}
            onReact={onReact}
            x={current.x}
            y={current.y}
            items={current.items}
            source={current.source}
            messageId={current.messageId}
            anchor={current.anchor}
            visible={visible}
            closing={!menu}
            selecting={Boolean(selecting)}
            // Deleted from the menu: no glide back, the copy drops at once
            // and the original plays its leave animation.
            dropped={!menu && Boolean(isLeaving?.(current.messageId))}
            onClose={onClose}
        />
    );
}
