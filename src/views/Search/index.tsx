'use client';

import { useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from '@/navigation';

import { AppContext } from '@/providers/AppProviders';
import { searchSite } from '../../api/search.api';
import { useDiscover } from '../../hooks/useDiscover';
import InputField from '../../components/Ui/InputField';
import Highlight, { HighlightProvider } from '../../components/Ui/Highlight';
import Tabs from '../../components/Ui/Tabs';
import { fromMatch } from '../../utils/highlight';
import {
    ActionButton,
    EmptyState,
    IconButton,
    Panel,
} from '../../components/Ui';
import {
    DiscoverPerson,
    DiscoverSection,
    PeopleSkeleton,
    PopularTags,
} from '../../components/Discover';
import ShortcutHint from '../../components/CommandPalette/ShortcutHint';
import { openCommandPalette } from '../../components/CommandPalette/store';
import { useQuickSearch } from '../../components/CommandPalette/useQuickSearch';
import { useRecentSearches } from '../../components/CommandPalette/useRecentSearches';

import PostPreview from '../../components/PostPreview';
import UserRow from '../../components/UserRow';
import ChevronRightIcon from '../../assets/svg/chevron-right.svg';
import CrossIcon from '../../assets/svg/cross-icon.svg';
import ClockIcon from '../../assets/svg/clock.svg';
import SearchIcon from '../../assets/svg/search.svg';

import SearchSuggestions, {
    type Suggestion,
} from '../../components/SearchSuggestions';

import './Search.scss';

const emptyResults = { posts: [], users: [] };

// How long a query has to stay unchanged after its results arrive before it
// counts as a "settled" search worth remembering.
const SETTLE_DELAY = 1200;
const SUGGESTED_TAGS = 4;
const SUGGESTED_PEOPLE = 4;
const IDLE_PEOPLE = 5;
const LEAVE_MS = 340;

type ResultTab = 'posts' | 'people';

const TabTitle = ({ title, count }: { title: string; count: number }) => (
    <>
        {title}
        <span className="search_page_tab_count">{count}</span>
    </>
);

const SearchPage = () => {
    const navigate = useNavigate();
    const { profile } = useContext(AppContext);
    const [searchParams, setSearchParams] = useSearchParams();
    const urlQuery = searchParams.get('q') || '';
    const [value, setValue] = useState<any>(urlQuery);
    const [results, setResults] = useState<any>(emptyResults);
    const [resultsQuery, setResultsQuery] = useState('');
    const [isLoading, setIsLoading] = useState<any>(false);
    const [pickedTab, setPickedTab] = useState<ResultTab | null>(null);
    const [focused, setFocused] = useState(false);
    const [dismissedFor, setDismissedFor] = useState<string | null>(null);
    const [highlightState, setHighlightState] = useState({
        key: '',
        index: -1,
    });
    const [leaving, setLeaving] = useState<string[]>([]);
    const inputRef = useRef<any>(null);
    const requestId = useRef(0);
    const suggestId = useId();

    const recent = useRecentSearches();
    const { remember } = recent;
    const discover = useDiscover(profile?._id);
    const tags = discover.data?.tags || [];
    const people = (discover.data?.people || []).slice(0, IDLE_PEOPLE);

    const trimmedValue = String(value).trim();
    const quick = useQuickSearch(value, { hashtags: true, delay: 150 });

    const suggestions = useMemo<Suggestion[]>(
        () => [
            ...quick.tags
                .filter(
                    (tag) => tag.toLowerCase() !== trimmedValue.toLowerCase(),
                )
                .slice(0, SUGGESTED_TAGS)
                .map((tag): Suggestion => ({
                    kind: 'tag',
                    id: `tag-${tag}`,
                    tag,
                })),
            ...quick.users
                .slice(0, SUGGESTED_PEOPLE)
                .map((user: any): Suggestion => ({
                    kind: 'user',
                    id: `user-${user._id}`,
                    user,
                })),
        ],
        [quick.tags, quick.users, trimmedValue],
    );

    const suggestOpen =
        focused &&
        trimmedValue.length >= 2 &&
        dismissedFor !== trimmedValue &&
        quick.query !== '' &&
        suggestions.length > 0;

    useEffect(() => {
        inputRef.current?.focus();
    }, []);

    // Nothing is highlighted (Enter searches) until the arrows are used; a new
    // query or new suggestions reset it.
    const highlightKey = `${trimmedValue}\n${quick.query}`;
    const highlight =
        highlightState.key === highlightKey ? highlightState.index : -1;
    const setHighlight = (index: number) =>
        setHighlightState({ key: highlightKey, index });

    const runSearch = (query: string) => {
        setValue(query);
        setSearchParams({ q: query }, { replace: true });
        setDismissedFor(query.trim());
        remember(query);
    };

    useEffect(() => {
        if (document.activeElement === inputRef.current) {
            return;
        }
        setValue(urlQuery);
    }, [urlQuery]);

    useEffect(() => {
        const trimmed = value.trim();
        const handle = window.setTimeout(() => {
            const next = trimmed ? { q: trimmed } : {};
            const current = searchParams.get('q') || '';
            if (current !== trimmed) {
                setSearchParams(next, { replace: true });
            }
        }, 200);

        return () => window.clearTimeout(handle);
    }, [value, searchParams, setSearchParams]);

    useEffect(() => {
        const trimmed = urlQuery.trim();

        setPickedTab(null);

        if (trimmed.length < 2) {
            requestId.current += 1;
            setResults(emptyResults);
            setResultsQuery('');
            setIsLoading(false);
            return;
        }

        const id = ++requestId.current;
        setIsLoading(true);

        const handle = window.setTimeout(async () => {
            const response = await searchSite(trimmed);
            if (id !== requestId.current) {
                return;
            }
            setResults(response?.data || emptyResults);
            setResultsQuery(trimmed);
            setIsLoading(false);
        }, 180);

        return () => window.clearTimeout(handle);
    }, [urlQuery]);

    const hasQuery = urlQuery.trim().length >= 2;
    const foundPeople = results.users || [];
    const posts = results.posts || [];
    const total = foundPeople.length + posts.length;
    const activeTab: ResultTab =
        pickedTab ?? (posts.length || !foundPeople.length ? 'posts' : 'people');

    useEffect(() => {
        if (isLoading || !resultsQuery || total === 0) {
            return;
        }

        const handle = window.setTimeout(
            () => remember(resultsQuery),
            SETTLE_DELAY,
        );

        return () => window.clearTimeout(handle);
    }, [isLoading, resultsQuery, total, remember]);

    const pickSuggestion = (item: Suggestion) => {
        if (item.kind === 'tag') {
            runSearch(item.tag);
            return;
        }

        if (item.kind === 'user') {
            remember(trimmedValue);
            navigate(`/users/${item.user.nick_name}`);
        }
    };

    const handleKeyDown = (event: any) => {
        if (event.nativeEvent?.isComposing) {
            return;
        }

        if (suggestOpen && event.key === 'ArrowDown') {
            event.preventDefault();
            setHighlight((highlight + 1) % suggestions.length);
            return;
        }

        if (suggestOpen && event.key === 'ArrowUp') {
            event.preventDefault();
            setHighlight(
                highlight <= 0 ? suggestions.length - 1 : highlight - 1,
            );
            return;
        }

        if (event.key === 'Enter') {
            if (suggestOpen && suggestions[highlight]) {
                event.preventDefault();
                pickSuggestion(suggestions[highlight]);
                return;
            }

            if (trimmedValue.length >= 2) {
                event.preventDefault();
                runSearch(trimmedValue);
            }
        }
    };

    // Rows fade and collapse first, then leave the list.
    const leaveThen = (keys: string[], done: () => void) => {
        const reduced = window.matchMedia(
            '(prefers-reduced-motion: reduce)',
        ).matches;

        if (reduced) {
            done();
            return;
        }

        setLeaving((current) => [...current, ...keys]);
        window.setTimeout(() => {
            done();
            setLeaving((current) =>
                current.filter((key) => !keys.includes(key)),
            );
        }, LEAVE_MS);
    };

    const recentItems = recent.items;
    const idleEmpty =
        !recentItems.length &&
        !discover.loading &&
        !tags.length &&
        !people.length;

    return (
        <div className="search_page">
            <div className="search_page_field">
                <InputField
                    ref={inputRef}
                    type="search"
                    className="search_page_input"
                    icon={<SearchIcon />}
                    value={value}
                    placeholder="What are you looking for?"
                    length={80}
                    onChange={(event: any) => {
                        setValue(event.target.value);
                        setDismissedFor(null);
                    }}
                    onClear={() => {
                        setValue('');
                        setSearchParams({}, { replace: true });
                    }}
                    onKeyDown={handleKeyDown}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    enterKeyHint="search"
                    aria-label="Search"
                    role="combobox"
                    aria-expanded={suggestOpen}
                    aria-controls={suggestId}
                    aria-autocomplete="list"
                    aria-activedescendant={
                        suggestOpen && highlight >= 0
                            ? `${suggestId}-${highlight}`
                            : undefined
                    }
                    autoComplete="off"
                />
                {value ? null : (
                    <ShortcutHint
                        keyName="K"
                        className="search_page_kbd"
                        title="Quick search"
                        onClick={openCommandPalette}
                    />
                )}
                <SearchSuggestions
                    id={suggestId}
                    open={suggestOpen}
                    items={suggestions}
                    highlight={highlight}
                    onHighlight={setHighlight}
                    onPick={pickSuggestion}
                    onDismiss={() => setDismissedFor(trimmedValue)}
                />
            </div>
            {!hasQuery ? (
                <div className="search_page_idle">
                    {recentItems.length ? (
                        <div
                            className={`search_page_collapse${
                                recentItems.every((query) =>
                                    leaving.includes(query),
                                )
                                    ? ' search_page_collapse_closed'
                                    : ''
                            }`}
                        >
                            <DiscoverSection
                                title="Recent searches"
                                className="search_page_section"
                                action={
                                    <ActionButton
                                        size="sm"
                                        onClick={() =>
                                            leaveThen(recentItems, recent.clear)
                                        }
                                    >
                                        Clear
                                    </ActionButton>
                                }
                            >
                                <ul className="search_page_recent">
                                    {recentItems.map((query) => (
                                        <li
                                            key={query}
                                            className={`search_page_recent_item${
                                                leaving.includes(query)
                                                    ? ' search_page_recent_item_leaving'
                                                    : ''
                                            }`}
                                        >
                                            <ActionButton
                                                variant="quiet"
                                                className="search_page_recent_query"
                                                onClick={() => runSearch(query)}
                                            >
                                                <ClockIcon
                                                    className="search_page_recent_icon"
                                                    aria-hidden="true"
                                                />
                                                <span className="search_page_recent_text">
                                                    {query}
                                                </span>
                                            </ActionButton>
                                            <IconButton
                                                size="sm"
                                                label={`Remove "${query}" from recent searches`}
                                                onClick={() =>
                                                    leaveThen([query], () =>
                                                        recent.remove(query),
                                                    )
                                                }
                                            >
                                                <CrossIcon aria-hidden="true" />
                                            </IconButton>
                                        </li>
                                    ))}
                                </ul>
                            </DiscoverSection>
                        </div>
                    ) : null}

                    {tags.length ? (
                        <DiscoverSection
                            title="Popular tags"
                            className="search_page_section"
                        >
                            <PopularTags tags={tags} />
                        </DiscoverSection>
                    ) : null}

                    {discover.loading || people.length ? (
                        <DiscoverSection
                            title="People"
                            className="search_page_section"
                        >
                            {discover.loading ? (
                                <PeopleSkeleton />
                            ) : (
                                <ul className="discover_people">
                                    {people.map((user: any) => (
                                        <DiscoverPerson
                                            key={user._id}
                                            user={user}
                                            meta="followers"
                                        />
                                    ))}
                                </ul>
                            )}
                        </DiscoverSection>
                    ) : null}

                    {idleEmpty ? (
                        <p className="search_page_hint">
                            At least two letters — then posts and people will
                            show up.
                        </p>
                    ) : null}
                </div>
            ) : isLoading && total === 0 ? (
                <p className="search_page_hint">Searching…</p>
            ) : total === 0 ? (
                <EmptyState
                    fill
                    icon={SearchIcon}
                    title="Nothing found"
                    hint="Try another word, a name or a #tag."
                />
            ) : (
                <div
                    className={`search_page_results${
                        isLoading ? ' search_page_results_stale' : ''
                    }`}
                    onClickCapture={() => remember(resultsQuery)}
                >
                    <Tabs
                        className="search_page_tabs"
                        label="Search results"
                        variant="segmented"
                        items={[
                            {
                                key: 'posts',
                                title: (
                                    <TabTitle
                                        title="Posts"
                                        count={posts.length}
                                    />
                                ),
                            },
                            {
                                key: 'people',
                                title: (
                                    <TabTitle
                                        title="People"
                                        count={foundPeople.length}
                                    />
                                ),
                            },
                        ]}
                        activeKey={activeTab}
                        onChange={(key: ResultTab) => setPickedTab(key)}
                    />

                    <HighlightProvider value={resultsQuery}>
                        {activeTab === 'people' ? (
                            <section
                                key="people"
                                className="search_page_group"
                                role="tabpanel"
                            >
                                {foundPeople.length ? (
                                    <Panel>
                                        {foundPeople.map((user: any) => (
                                            <UserRow
                                                key={user._id}
                                                user={user}
                                                status={false}
                                                onClick={() =>
                                                    navigate(
                                                        `/users/${user.nick_name}`,
                                                    )
                                                }
                                                description={
                                                    user.description ? (
                                                        <Highlight>
                                                            {fromMatch(
                                                                user.description,
                                                                resultsQuery,
                                                            )}
                                                        </Highlight>
                                                    ) : (
                                                        'Profile on the site'
                                                    )
                                                }
                                                trailing={
                                                    <ChevronRightIcon
                                                        className="search_page_chevron"
                                                        aria-hidden="true"
                                                    />
                                                }
                                            />
                                        ))}
                                    </Panel>
                                ) : (
                                    <p className="search_page_hint">
                                        No people match this search.
                                    </p>
                                )}
                            </section>
                        ) : (
                            <section
                                key="posts"
                                className="search_page_group search_page_posts"
                                role="tabpanel"
                            >
                                {posts.length ? (
                                    <Panel>
                                        {posts.map((post: any) => (
                                            <PostPreview
                                                key={post._id}
                                                post={post}
                                                href={`/posts/${post._id}`}
                                                media="side"
                                                showDate
                                            />
                                        ))}
                                    </Panel>
                                ) : (
                                    <p className="search_page_hint">
                                        No posts match this search.
                                    </p>
                                )}
                            </section>
                        )}
                    </HighlightProvider>
                </div>
            )}
        </div>
    );
};

export default SearchPage;
