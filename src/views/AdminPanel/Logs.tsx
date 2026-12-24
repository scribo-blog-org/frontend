'use client';

import {
    Fragment,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
} from 'react';

import { AppContext } from '@/providers/AppProviders';

import { getAllLogs } from '../../api/logs.api';
import { getUsers } from '../../api/users.api';
import { getPosts } from '../../api/posts.api';
import { format_message_date_label } from '../../utils/format';
import { formatMoment } from './DashboardParts/format';

import ActionButton from '../../components/Ui/ActionButton';
import InfiniteScroll from '../../components/Ui/InfiniteScroll';
import { usePagedList } from '../../hooks/usePagedList';

import LogDetails, { namesOf } from './LogDetails';
import LogDrawer, { useLogDrawer } from './LogDrawer';
import LogRow from './LogRow';
import LogsSkeleton from './LogsSkeleton';
import { useLogsToolbar, useReload } from './logsToolbar';
import { typeOf } from './logTypes';
import { LOG_CHUNK, LOG_WINDOW_PAGES } from './logWindow';

import './Logs.scss';

const PAGE_SIZE = LOG_CHUNK;
const ENTITY_FILTERS = [
    'user',
    'post',
    'conversation',
    'support_request',
    'role',
    'request',
];

const LIVE_MS = 3000;
const POSTS_BATCH = 50;

const logKey = (log: any) => String(log._id);

const dayKey = (date: any) => new Date(date).toDateString();

const LogsPage = () => {
    const { showToast } = useContext(AppContext);
    const [users, setUsers] = useState<any[]>([]);
    const [posts, setPosts] = useState<any[]>([]);
    const {
        entity: filter,
        setEntity: setFilter,
        setEntityName,
        typeFilter,
        levelFilter,
        dateFrom,
        dateTo,
        search,
        live,
    } = useLogsToolbar();
    const rootRef = useRef<any>(null);

    const applyFilter = (next: any) => {
        const type = next?.type ?? null;
        const id = next?.id ?? null;

        if (filter.type === type && filter.id === id) {
            return;
        }

        setFilter({ type, id });
    };

    const fetchLogsPage = useCallback(
        async (page: number) => {
            const query: any = { page, limit: PAGE_SIZE };

            if (typeFilter !== 'all') {
                query.type = typeFilter;
            }

            if (levelFilter !== 'all') {
                query.level = levelFilter;
            }

            if (dateFrom) {
                query.from = new Date(dateFrom).toISOString();
            }

            if (dateTo) {
                query.to = new Date(dateTo).toISOString();
            }

            if (search) {
                query.search = search;
            }

            if (
                filter.type &&
                filter.id &&
                ENTITY_FILTERS.includes(filter.type)
            ) {
                query[filter.type] = filter.id;
            }

            const result = await getAllLogs(query);

            if (!result.status) {
                showToast({ type: 'error', message: result.message });
                return null;
            }

            return {
                items: result.data?.items || [],
                pages: result.data?.pagination?.pages || 0,
            };
        },
        [
            typeFilter,
            levelFilter,
            dateFrom,
            dateTo,
            search,
            filter.type,
            filter.id,
            showToast,
        ],
    );

    const feed = usePagedList({
        fetchPage: fetchLogsPage,
        resetKey: JSON.stringify([
            typeFilter,
            levelFilter,
            dateFrom,
            dateTo,
            search,
            filter.type,
            filter.id,
        ]),
        windowPages: LOG_WINDOW_PAGES,
    });
    const logs = feed.items;
    const refreshFeed = feed.refresh;
    const drawer = useLogDrawer(logs, logKey);
    const closeDrawer = drawer.close;

    useReload(refreshFeed);

    useEffect(() => {
        if (!live) {
            return;
        }

        const timer = setInterval(() => {
            if (!document.hidden) {
                refreshFeed();
            }
        }, LIVE_MS);

        return () => clearInterval(timer);
    }, [live, refreshFeed]);

    useEffect(() => {
        const knownIds = new Set(posts.map((post: any) => post._id));
        const missingIds = [
            ...new Set(logs.map((log: any) => log.data?.post).filter(Boolean)),
        ].filter((id: any) => !knownIds.has(id));

        if (!missingIds.length) {
            return;
        }

        let cancelled = false;

        const fetchPosts = async () => {
            const results = await Promise.all(
                Array.from(
                    { length: Math.ceil(missingIds.length / POSTS_BATCH) },
                    (_: any, index: any) =>
                        getPosts({
                            _id: missingIds.slice(
                                index * POSTS_BATCH,
                                (index + 1) * POSTS_BATCH,
                            ),
                            limit: POSTS_BATCH,
                        }),
                ),
            );

            if (cancelled) {
                return;
            }

            const loaded = results.flatMap(
                (result: any) => result?.data?.items || [],
            );

            if (loaded.length) {
                setPosts((prev: any) => [...prev, ...loaded]);
            }
        };

        fetchPosts();

        return () => {
            cancelled = true;
        };
    }, [logs, posts]);

    useEffect(() => {
        const fetchUsers = async () => {
            const userIds = [
                ...new Set(
                    logs
                        .flatMap((log: any) => [
                            log.data?.user,
                            log.data?.updated_user,
                            log.data?.target_user,
                        ])
                        .filter(Boolean),
                ),
            ];

            if (!userIds.length) {
                return;
            }

            const usersResult = await getUsers(
                userIds.map((_id: any) => ({ _id })),
            );

            if (usersResult.status) {
                setUsers(usersResult.data);
            }
        };

        fetchUsers();
    }, [logs]);

    useEffect(() => {
        rootRef.current?.scrollTo({ top: 0 });
        closeDrawer();
    }, [
        filter.type,
        filter.id,
        typeFilter,
        levelFilter,
        dateFrom,
        dateTo,
        search,
        closeDrawer,
    ]);

    // Names the chip of a filter that came from a row or from the address.
    const filterName =
        filter.type === 'user'
            ? users.find((user: any) => user._id === filter.id)?.nick_name
            : filter.type === 'post'
              ? (posts.find((post: any) => post._id === filter.id)?.title ??
                logs.find((log: any) => log.data?.post === filter.id)?.data
                    ?.post_title)
              : filter.type === 'conversation'
                ? logs.find(
                      (log: any) =>
                          log.data?.conversation === filter.id &&
                          log.data?.title,
                  )?.data?.title
                : undefined;

    useEffect(() => {
        setEntityName(filterName);
    }, [filterName, setEntityName]);

    const opened = drawer.item;
    const requestId = opened?.data?.request?.id;

    return (
        <>
            <div className="logs_list" ref={rootRef}>
                {feed.loading && !logs.length ? (
                    <LogsSkeleton />
                ) : logs.length ? (
                    <InfiniteScroll
                        hasNext={feed.hasNext}
                        loadingNext={feed.loadingNext}
                        onLoadNext={feed.loadNext}
                        hasPrev={feed.hasPrev}
                        loadingPrev={feed.loadingPrev}
                        onLoadPrev={feed.loadPrev}
                    >
                        {logs.map((log: any, index: any) => (
                            <Fragment key={log._id}>
                                {index === 0 ||
                                dayKey(logs[index - 1].date_time) !==
                                    dayKey(log.date_time) ? (
                                    <div className="logs_day">
                                        {format_message_date_label(
                                            log.date_time,
                                        )}
                                    </div>
                                ) : null}
                                <LogRow
                                    log={log}
                                    users={users}
                                    posts={posts}
                                    setFilter={applyFilter}
                                    selected={drawer.isOpen(log)}
                                    onOpen={() => drawer.show(log)}
                                />
                            </Fragment>
                        ))}
                    </InfiniteScroll>
                ) : (
                    <p className="logs_empty">No events</p>
                )}
            </div>

            <LogDrawer
                drawer={drawer}
                hasMore={feed.hasNext}
                title={opened ? typeOf(opened).title : ''}
                time={opened ? formatMoment(opened.date_time) : ''}
                action={
                    requestId ? (
                        <ActionButton
                            variant="quiet"
                            size="sm"
                            onClick={() => {
                                closeDrawer();
                                applyFilter({
                                    type: 'request',
                                    id: String(requestId),
                                });
                            }}
                        >
                            All events of this request
                        </ActionButton>
                    ) : null
                }
            >
                {opened ? (
                    <LogDetails
                        log={opened}
                        names={namesOf(opened, users, posts)}
                        setFilter={(next: any) => {
                            closeDrawer();
                            applyFilter(next);
                        }}
                    />
                ) : null}
            </LogDrawer>
        </>
    );
};

export default LogsPage;
