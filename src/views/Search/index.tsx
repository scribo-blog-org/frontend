'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from '@/navigation';

import { searchSite } from '../../api/search.api';
import PageHeader from '../../components/PageHeader';
import InputField from '../../components/Ui/InputField';
import Tabs from '../../components/Ui/Tabs';
import { Panel } from '../../components/Ui';

import PostPreview from '../../components/PostPreview';
import UserRow from '../../components/UserRow';
import ChevronRightIcon from '../../assets/svg/chevron-right.svg';
import CrossIcon from '../../assets/svg/cross-icon.svg';

import {
    clearRecentSearches,
    pushRecentSearch,
    readRecentSearches,
    removeRecentSearch,
} from './recentSearches';

import './Search.scss';

const emptyResults = { posts: [], users: [] };

// How long a query has to stay unchanged after its results arrive before it
// counts as a "settled" search worth remembering.
const SETTLE_DELAY = 1200;

type ResultTab = 'posts' | 'people';

const TabTitle = ({ title, count }: { title: string; count: number }) => (
    <>
        {title}
        <span className="search_page_tab_count">{count}</span>
    </>
);

const SearchPage = () => {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const urlQuery = searchParams.get('q') || '';
    const [value, setValue] = useState<any>(urlQuery);
    const [results, setResults] = useState<any>(emptyResults);
    const [resultsQuery, setResultsQuery] = useState('');
    const [isLoading, setIsLoading] = useState<any>(false);
    const [recent, setRecent] = useState<string[]>([]);
    const [pickedTab, setPickedTab] = useState<ResultTab | null>(null);
    const inputRef = useRef<any>(null);
    const requestId = useRef(0);

    useEffect(() => {
        inputRef.current?.focus();
        setRecent(readRecentSearches());
    }, []);

    const remember = useCallback((query: string) => {
        if (query.trim().length >= 2) {
            setRecent(pushRecentSearch(query));
        }
    }, []);

    const runSearch = (query: string) => {
        setValue(query);
        setSearchParams({ q: query }, { replace: true });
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
    const people = results.users || [];
    const posts = results.posts || [];
    const total = people.length + posts.length;
    const activeTab: ResultTab =
        pickedTab ?? (posts.length || !people.length ? 'posts' : 'people');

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

    const handleKeyDown = (event: any) => {
        if (event.key === 'Enter') {
            const trimmed = value.trim();

            if (trimmed.length >= 2) {
                event.preventDefault();
                runSearch(trimmed);
            }
        }
    };

    const removeRecent = (query: string) =>
        setRecent(removeRecentSearch(query));

    return (
        <div className="search_page">
            <PageHeader title="Search" description="Posts and people." />
            <div className="search_page_field">
                <InputField
                    ref={inputRef}
                    type="search"
                    className={value ? 'search_page_input' : ''}
                    value={value}
                    placeholder="Posts, people"
                    length={80}
                    onChange={(event: any) => setValue(event.target.value)}
                    onKeyDown={handleKeyDown}
                    enterKeyHint="search"
                    aria-label="Search"
                />
                {value ? (
                    <button
                        type="button"
                        className="search_page_clear app-transition"
                        aria-label="Clear"
                        onClick={() => {
                            setValue('');
                            setSearchParams({}, { replace: true });
                            inputRef.current?.focus();
                        }}
                    >
                        <CrossIcon />
                    </button>
                ) : null}
            </div>
            {!hasQuery ? (
                <div className="search_page_idle">
                    {recent.length ? (
                        <section
                            className="search_page_recent"
                            aria-label="Recent searches"
                        >
                            <header className="search_page_recent_head">
                                <h3 className="search_page_recent_title">
                                    Recent searches
                                </h3>
                                <button
                                    type="button"
                                    className="search_page_recent_clear app-transition"
                                    onClick={() =>
                                        setRecent(clearRecentSearches())
                                    }
                                >
                                    Clear
                                </button>
                            </header>
                            <ul className="search_page_chips">
                                {recent.map((query) => (
                                    <li
                                        key={query}
                                        className="search_page_chip app-transition"
                                    >
                                        <button
                                            type="button"
                                            className="search_page_chip_query"
                                            onClick={() => runSearch(query)}
                                        >
                                            {query}
                                        </button>
                                        <button
                                            type="button"
                                            className="search_page_chip_remove app-transition"
                                            aria-label={`Remove "${query}" from recent searches`}
                                            onClick={() => removeRecent(query)}
                                        >
                                            <CrossIcon aria-hidden="true" />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ) : null}
                    <p className="search_page_hint">
                        At least two letters — then posts and people will show
                        up.
                    </p>
                </div>
            ) : isLoading ? (
                <p className="search_page_hint">Searching…</p>
            ) : total === 0 ? (
                <p className="search_page_hint">Nothing found.</p>
            ) : (
                <div
                    className="search_page_results"
                    onClickCapture={() => remember(resultsQuery)}
                >
                    <Tabs
                        className="search_page_tabs"
                        label="Search results"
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
                                        count={people.length}
                                    />
                                ),
                            },
                        ]}
                        activeKey={activeTab}
                        onChange={(key: ResultTab) => setPickedTab(key)}
                    />

                    {activeTab === 'people' ? (
                        <section
                            key="people"
                            className="search_page_group"
                            role="tabpanel"
                        >
                            {people.length ? (
                                <Panel>
                                    {people.map((user: any) => (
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
                                                user.description ||
                                                'Profile on the site'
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
                </div>
            )}
        </div>
    );
};

export default SearchPage;
