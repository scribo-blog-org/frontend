'use client';

import {
    useCallback,
    useContext,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { createPortal } from 'react-dom';

import { useLocation } from '@/navigation';
import { AppContext } from '@/providers/AppProviders';
import { FeedHeaderContext } from '@/layouts/FeedLayout/context';
import {
    getPosts,
    unwrapPostsResponse,
    POSTS_PAGE_LIMIT,
} from '../../api/posts.api';

import './Posts.scss';

import PostsFilters from '../../components/PostsFilters';
import PostIcon from '../../assets/svg/post.svg';
import EmptyState from '../Ui/EmptyState';
import PostCard from '../PostCard';
import InfiniteScroll from '../Ui/InfiniteScroll';
import Loading from '../Ui/Loading';
import { PostListSkeleton, SkeletonGate } from '../Ui/Skeleton';
import { usePagedList } from '../../hooks/usePagedList';
import { usePostSaved } from '../PostComposer/postEvents';
import {
    readFeedPosition,
    recallFeed,
    rememberFeed,
    restoreFeedPosition,
} from '../../utils/feedMemory';
import { useFeedRewind } from './useFeedRewind';

const PAGE_LIMIT = POSTS_PAGE_LIMIT;
const MAX_PAGE_LIMIT = 50;
const EMPTY_QUERY: any = {};

const followIds = (profile: any) =>
    (profile?.follows || []).map((item: any) =>
        String(item._id || item).toLowerCase(),
    );

const Posts = ({
    query = EMPTY_QUERY,
    postsFilters = [],
    wait = false,
    feed: controlledFeed,
    showFilters = true,
    isLoading: controlledLoading = false,
    initialPosts = [],
    initialPagesCount = 0,
    empty = null,
    beforeList = null,
    filtersEnd = null,
    // Going back to this feed returns to the same posts and scroll position.
    keepPosition = false,
}: any) => {
    const isControlled = Boolean(controlledFeed);
    const { profile } = useContext(AppContext);
    const { tabsSlot } = useContext(FeedHeaderContext);
    const columnRef = useRef<HTMLDivElement>(null);
    const rewind = useFeedRewind(columnRef);

    const { key: locationKey, pathname } = useLocation();
    const [feedPage] = useState({ key: locationKey, pathname });
    const viewer = String(profile?._id || '');
    const [restored] = useState(() =>
        keepPosition ? recallFeed(locationKey, viewer) : null,
    );

    const [tab, setTab] = useState<'all' | 'following'>(
        restored?.tab ??
            (postsFilters.includes('following') ? 'following' : 'all'),
    );

    const queryKey = JSON.stringify(query);

    const filtersKey = postsFilters.join(',');
    const lastFiltersKey = useRef(filtersKey);

    useEffect(() => {
        if (lastFiltersKey.current === filtersKey) {
            return;
        }

        lastFiltersKey.current = filtersKey;
        setTab(filtersKey.includes('following') ? 'following' : 'all');
    }, [filtersKey]);

    const filters = useMemo(
        () => [
            { _id: 'all', name: 'All', isActive: tab === 'all' },
            ...(profile?._id
                ? [
                      {
                          _id: 'subscription',
                          name: 'Following',
                          isActive: tab === 'following',
                      },
                  ]
                : []),
        ],
        [tab, profile?._id],
    );

    const baseQuery = useMemo(() => {
        const extraQuery = JSON.parse(queryKey);
        const subscriptionFilterActive = tab === 'following' && profile?._id;
        const next = {
            expand: 'author',
            limit: PAGE_LIMIT,
            ...extraQuery,
        };

        if (subscriptionFilterActive) {
            const follows = followIds({ follows: profile?.follows });

            if (extraQuery.author) {
                const authors = (
                    Array.isArray(extraQuery.author)
                        ? extraQuery.author
                        : [extraQuery.author]
                ).map((id: any) => String(id).toLowerCase());
                const intersect = authors.filter((id: any) =>
                    follows.includes(id),
                );

                if (!intersect.length) {
                    return { empty: true };
                }

                next.author = intersect;
            } else if (!follows.length) {
                return { empty: true };
            } else {
                next.author = follows;
            }
        }

        return next;
    }, [tab, profile, queryKey]);

    const resetKey = JSON.stringify(baseQuery);

    const fetchPage = useCallback(
        async (page: number) => {
            if (baseQuery.empty) {
                return { items: [], pages: 0, total: 0 };
            }

            const response = await getPosts({ ...baseQuery, page });
            const { items, pagination } = unwrapPostsResponse(response);

            if (response?.status === true || items.length) {
                return {
                    items,
                    pages: pagination.pages || 0,
                    total: pagination.total,
                };
            }

            return null;
        },
        [baseQuery],
    );

    const ownFeed = usePagedList({
        fetchPage,
        resetKey,
        enabled: !isControlled && !wait,
        initial: { items: initialPosts, pages: initialPagesCount },
        restored,
    });

    const feed = controlledFeed ?? ownFeed;
    const loading = isControlled ? Boolean(controlledLoading) : feed.loading;

    const leavingRef = useRef<any>(null);
    leavingRef.current = { viewer, tab, feed: ownFeed };

    // The address changes a moment before the feed is taken off the screen, and
    // the scroll is reset right then: remember the place as the address goes.
    useLayoutEffect(() => {
        const column = columnRef.current;
        const scroller = column?.closest<HTMLElement>('.app-shell_content');

        if (
            !keepPosition ||
            !column ||
            !scroller ||
            pathname !== feedPage.pathname
        ) {
            return;
        }

        const release =
            restored && locationKey === feedPage.key
                ? restoreFeedPosition(column, scroller, restored)
                : null;

        return () => {
            release?.();

            const { feed: left, ...rest } = leavingRef.current;

            rememberFeed(locationKey, {
                ...rest,
                items: left.items,
                page: left.page,
                pages: left.pages,
                total: left.total,
                ...readFeedPosition(column, scroller),
            });
        };
    }, [keepPosition, restored, locationKey, pathname, feedPage]);

    // The restored posts may have changed meanwhile (a like, an edit, a
    // deletion on the post page): load them again in place.
    const restoredKey = useRef(restored ? resetKey : null);
    const setOwnItems = ownFeed.setItems;

    useEffect(() => {
        if (!restored || restoredKey.current !== resetKey || baseQuery.empty) {
            restoredKey.current = null;
            return;
        }

        let cancelled = false;
        const count = restored.page * PAGE_LIMIT;
        const requests = Array.from(
            { length: Math.ceil(count / MAX_PAGE_LIMIT) },
            (_, index) =>
                getPosts({
                    ...baseQuery,
                    page: index + 1,
                    limit: MAX_PAGE_LIMIT,
                }),
        );

        void Promise.all(requests).then((responses) => {
            if (
                cancelled ||
                responses.some((response: any) => response?.status !== true)
            ) {
                return;
            }

            const fresh = responses
                .flatMap((response) => unwrapPostsResponse(response).items)
                .slice(0, count);
            const known = new Set(fresh.map((post: any) => String(post._id)));

            // Pages loaded while this was on its way stay after them.
            setOwnItems((items: any[]) => [
                ...fresh,
                ...items
                    .slice(restored.items.length)
                    .filter((post: any) => !known.has(String(post._id))),
            ]);
        });

        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [resetKey, restored, setOwnItems]);

    usePostSaved(({ mode, post }) => {
        const setItems = feed.setItems;

        if (!setItems) {
            return;
        }

        if (mode === 'edit') {
            setItems((items: any[]) =>
                items.map((item: any) =>
                    String(item._id) === String(post._id)
                        ? { ...item, ...post }
                        : item,
                ),
            );
            return;
        }

        if (isControlled || baseQuery.empty || tab !== 'all') {
            return;
        }

        const extraQuery = JSON.parse(queryKey);
        const authorId = String(post.author?._id ?? post.author);
        const authors = extraQuery.author
            ? [].concat(extraQuery.author).map(String)
            : null;
        const otherFilters = Object.keys(extraQuery).some(
            (key) => key !== 'author',
        );

        if (otherFilters || (authors && !authors.includes(authorId))) {
            return;
        }

        setItems((items: any[]) =>
            items.some((item: any) => String(item._id) === String(post._id))
                ? items
                : [post, ...items],
        );
    });

    const lastResetKey = useRef<string | null>(null);

    useEffect(() => {
        if (isControlled) {
            return;
        }

        if (
            lastResetKey.current !== null &&
            lastResetKey.current !== resetKey
        ) {
            rewind();
        }

        lastResetKey.current = resetKey;
    }, [isControlled, resetKey, rewind]);

    const handleFilters = (id: string) => {
        const next = id === 'subscription' ? 'following' : 'all';

        if (next === tab) {
            rewind();
            feed.refresh?.();
            return;
        }

        setTab(next);
    };

    const filtersNode =
        showFilters && !isControlled ? (
            <PostsFilters
                filters={filters}
                onSelect={handleFilters}
                inBar={Boolean(tabsSlot)}
                end={filtersEnd}
            />
        ) : null;

    return (
        <div className="posts posts_columns" id="posts_column" ref={columnRef}>
            {filtersNode && tabsSlot
                ? createPortal(filtersNode, tabsSlot)
                : filtersNode}

            {beforeList}

            {loading && feed.items.length === 0 ? (
                <SkeletonGate>
                    <PostListSkeleton count={4} />
                </SkeletonGate>
            ) : feed.items.length === 0 ? (
                (empty ?? (
                    <EmptyState fill icon={PostIcon} title="No posts yet" />
                ))
            ) : (
                <InfiniteScroll
                    hasNext={feed.hasNext}
                    loadingNext={feed.loadingNext}
                    onLoadNext={feed.loadNext}
                    loader={<Loading size={32} />}
                >
                    {feed.items.map((post: any) => (
                        <PostCard
                            key={post._id}
                            post={post}
                            setPosts={feed.setItems}
                        />
                    ))}
                </InfiniteScroll>
            )}
        </div>
    );
};

export default Posts;
