'use client';

import {
    Fragment,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';

import { AppContext } from '@/providers/AppProviders';

import { getRuntimeLogs } from '../../api/logs.api';
import { format_message_date_label } from '../../utils/format';
import { formatClock, formatMoment } from './DashboardParts/format';

import ChevronRightIcon from '../../assets/svg/chevron-right.svg';

import ActionButton from '../../components/Ui/ActionButton';
import Highlight from '../../components/Ui/Highlight';
import InfiniteScroll from '../../components/Ui/InfiniteScroll';
import Tooltip from '../../components/Ui/Tooltip';

import LogDrawer, { useLogDrawer } from './LogDrawer';
import { LogRowItem, findRuntimeMatch } from './LogRowItem';
import LogsSkeleton from './LogsSkeleton';
import RuntimeLogDetails, { queryString } from './RuntimeLogDetails';
import {
    RUNTIME_SERVICES,
    SERVICE_LABELS,
    useLogsToolbar,
    useReload,
} from './logsToolbar';
import {
    durationTone,
    formatDuration,
    statusTone,
    toneClass,
} from './logFormat';
import { LEVELS } from './logTypes';
import { LOG_CHUNK, LOG_WINDOW } from './logWindow';

import './Logs.scss';
import './RuntimeLogs.scss';

const LIVE_MS = 3000;

const dayKey = (date: any) => new Date(date).toDateString();

const clock = (date: any) => {
    const value = new Date(date);

    return `${formatClock(value)}.${String(value.getMilliseconds()).padStart(3, '0')}`;
};

const statusOf = (entry: any) => {
    const status = Number(entry.data?.status);

    return Number.isFinite(status) && status > 0 ? status : null;
};

const withKeys = (list: any[]) => {
    const seen = new Map<string, number>();

    return list.map((entry: any) => {
        const base = `${entry.service}|${entry.ts}|${entry.msg}|${entry.data?.request_id ?? ''}`;
        const count = seen.get(base) ?? 0;

        seen.set(base, count + 1);

        return { entry, key: `${base}#${count}` };
    });
};

const itemKey = (item: any) => item.key;

const RuntimeRow = ({ entry, selected, onOpen }: any) => {
    const status = statusOf(entry);
    const ms = Number(entry.data?.total_ms);
    const note = entry.data?.error_message;
    const query = queryString(entry.data?.query);

    return (
        <LogRowItem
            className="rt_log_row"
            level={entry.level}
            selected={selected}
            onOpen={onOpen}
            watch={[entry]}
            findMatch={(text) => findRuntimeMatch(entry, text)}
        >
            <span
                className="log_row_level"
                title={LEVELS[entry.level as keyof typeof LEVELS]}
            />
            <span className="rt_time">{clock(entry.ts)}</span>
            <span className="rt_source">
                <Highlight>
                    {SERVICE_LABELS[entry.service] ?? entry.service}
                </Highlight>
            </span>
            <span className="rt_msg">
                <Highlight>{entry.msg}</Highlight>
                {query ? (
                    <span className="rt_query">
                        <Highlight>{query}</Highlight>
                    </span>
                ) : null}
                {note ? (
                    <span className="rt_note">
                        <Highlight>{note}</Highlight>
                    </span>
                ) : null}
            </span>
            <span className={`rt_status${toneClass(statusTone(status))}`}>
                {status ? <Highlight>{status}</Highlight> : null}
            </span>
            <span className={`rt_took${toneClass(durationTone(ms))}`}>
                {Number.isFinite(ms) ? formatDuration(ms) : ''}
            </span>
            <ChevronRightIcon className="log_row_chevron" />
        </LogRowItem>
    );
};

const RuntimeLogs = () => {
    const { showToast } = useContext(AppContext);
    const {
        setSearchText,
        search,
        levelFilter,
        dateFrom,
        dateTo,
        statusFilter: status,
        minMs: from,
        maxMs: upTo,
        live,
        services,
        setServices,
    } = useLogsToolbar();
    const [items, setItems] = useState<any[]>([]);
    // cursors of the loaded window: older entries (`before`) and newer
    // entries (`after`, null while the window starts at the newest entry)
    const [next, setNext] = useState<string | null>(null);
    const [prev, setPrev] = useState<string | null>(null);
    const [available, setAvailable] = useState<boolean>(true);
    const [loadedKey, setLoadedKey] = useState<string>('');
    const loadedRef = useRef<string>('');
    const itemsRef = useRef<any[]>(items);
    const prevRef = useRef<string | null>(prev);
    const [loadingNext, setLoadingNext] = useState<boolean>(false);
    const [loadingPrev, setLoadingPrev] = useState<boolean>(false);
    const busyRef = useRef<boolean>(false);

    itemsRef.current = items;
    prevRef.current = prev;

    const sources = services.join(',');

    // `limit` is the size of one fetch: the whole window for a fresh load,
    // a single chunk when scrolling
    const query = useCallback(
        (
            cursor: { before?: string | null; after?: string | null } = {},
            limit = LOG_WINDOW,
        ) => {
            const params: any = { sources, limit };

            if (levelFilter !== 'all') {
                params.level = levelFilter;
            }

            if (search) {
                params.q = search;
            }

            if (dateFrom) {
                params.from = new Date(dateFrom).toISOString();
            }

            if (dateTo) {
                params.to = new Date(dateTo).toISOString();
            }

            if (status) {
                params.status = status;
            }

            if (from) {
                params.min_ms = from;
            }

            if (upTo) {
                params.max_ms = upTo;
            }

            if (cursor.before) {
                params.before = cursor.before;
            }

            if (cursor.after) {
                params.after = cursor.after;
            }

            return params;
        },
        [sources, levelFilter, search, dateFrom, dateTo, status, from, upTo],
    );

    const load = useCallback(
        async (silent = false) => {
            const params = query();
            const paramsKey = JSON.stringify(params);

            if (silent && loadedRef.current !== paramsKey) {
                return;
            }

            const result = await getRuntimeLogs(params);

            if (!result?.status) {
                if (!silent) {
                    showToast({
                        type: 'error',
                        message: result?.message || 'Failed to load logs',
                    });
                    loadedRef.current = paramsKey;
                    setLoadedKey(paramsKey);
                }

                return;
            }

            const fetched: any[] = result.data?.items || [];

            if (silent) {
                // new entries only belong on top while the window starts at
                // the newest entry; otherwise they come in when scrolling up
                if (prevRef.current !== null) {
                    return;
                }

                const current = itemsRef.current;
                const known = new Set(
                    withKeys(current).map((item) => item.key),
                );
                const fresh = withKeys(fetched)
                    .filter((item) => !known.has(item.key))
                    .map((item) => item.entry);

                if (!fresh.length) {
                    return;
                }

                const merged = [...fresh, ...current];

                if (merged.length > LOG_WINDOW) {
                    const kept = merged.slice(0, LOG_WINDOW);

                    // what fell off the bottom is loaded again when scrolling
                    setItems(kept);
                    setNext(kept[kept.length - 1].ts);
                } else {
                    setItems(merged);
                }

                return;
            }

            setItems(fetched);
            setNext(result.data?.next ?? null);
            setPrev(null);
            setAvailable(result.data?.available !== false);
            loadedRef.current = paramsKey;
            setLoadedKey(paramsKey);
        },
        [query, showToast],
    );

    // older entries: append, and drop the top of the window when it is full
    const loadNext = useCallback(async () => {
        if (!next || busyRef.current) {
            return;
        }

        const key = loadedRef.current;

        busyRef.current = true;
        setLoadingNext(true);

        const result = await getRuntimeLogs(query({ before: next }, LOG_CHUNK));

        busyRef.current = false;
        setLoadingNext(false);

        if (!result?.status || loadedRef.current !== key) {
            return;
        }

        const merged = [...itemsRef.current, ...(result.data?.items || [])];
        const dropped = Math.max(0, merged.length - LOG_WINDOW);
        const kept = merged.slice(dropped);

        setItems(kept);
        setNext(result.data?.next ?? null);

        if (dropped) {
            // entries above the window are fetched with `after` on the way up
            setPrev(kept[0].ts);
        }
    }, [next, query]);

    // newer entries: prepend, and drop the bottom of the window when it is full
    const loadPrev = useCallback(async () => {
        if (!prev || busyRef.current) {
            return;
        }

        const key = loadedRef.current;

        busyRef.current = true;
        setLoadingPrev(true);

        const result = await getRuntimeLogs(query({ after: prev }, LOG_CHUNK));

        busyRef.current = false;
        setLoadingPrev(false);

        if (!result?.status || loadedRef.current !== key) {
            return;
        }

        const merged = [...(result.data?.items || []), ...itemsRef.current];
        const kept = merged.slice(0, LOG_WINDOW);

        setItems(kept);
        setPrev(result.data?.prev ?? null);

        if (merged.length > LOG_WINDOW) {
            setNext(kept[kept.length - 1].ts);
        }
    }, [prev, query]);

    useEffect(() => {
        load();
    }, [load]);

    useEffect(() => {
        if (!live) {
            return;
        }

        const timer = setInterval(() => {
            if (!document.hidden) {
                load(true);
            }
        }, LIVE_MS);

        return () => clearInterval(timer);
    }, [live, load]);

    const loading = loadedKey !== JSON.stringify(query());
    const keyed = useMemo(() => withKeys(items), [items]);
    const drawer = useLogDrawer(keyed, itemKey);
    const closeDrawer = drawer.close;
    const opened = drawer.item?.entry;
    const chainId = opened?.data?.trace_id || opened?.data?.request_id;

    useReload(load);

    useEffect(() => {
        closeDrawer();
    }, [query, closeDrawer]);

    return (
        <>
            <div className="logs_list">
                <div className="rt_head">
                    <span />
                    <span>Time</span>
                    <span>Source</span>
                    <span>Message</span>
                    <span>Status</span>
                    <span>Duration</span>
                    <span />
                </div>
                {loading && !items.length ? (
                    <LogsSkeleton />
                ) : items.length ? (
                    <InfiniteScroll
                        hasNext={Boolean(next)}
                        loadingNext={loadingNext}
                        onLoadNext={loadNext}
                        hasPrev={Boolean(prev)}
                        loadingPrev={loadingPrev}
                        onLoadPrev={loadPrev}
                    >
                        {keyed.map((item, index) => (
                            <Fragment key={item.key}>
                                {index === 0 ||
                                dayKey(keyed[index - 1].entry.ts) !==
                                    dayKey(item.entry.ts) ? (
                                    <div className="logs_day">
                                        {format_message_date_label(
                                            item.entry.ts,
                                        )}
                                    </div>
                                ) : null}
                                <RuntimeRow
                                    entry={item.entry}
                                    selected={drawer.isOpen(item)}
                                    onOpen={() => drawer.show(item)}
                                />
                            </Fragment>
                        ))}
                    </InfiniteScroll>
                ) : (
                    <p className="logs_empty">
                        {available
                            ? 'No log entries'
                            : 'Log files are not available for the selected services'}
                    </p>
                )}
            </div>

            <LogDrawer
                drawer={drawer}
                hasMore={Boolean(next)}
                title={
                    opened
                        ? `${SERVICE_LABELS[opened.service] ?? opened.service} log`
                        : ''
                }
                time={opened ? formatMoment(opened.ts) : ''}
                action={
                    chainId ? (
                        <Tooltip text="Every log entry of the frontend, backend and socket that carries this id">
                            <ActionButton
                                variant="quiet"
                                size="sm"
                                onClick={() => {
                                    closeDrawer();
                                    setServices(RUNTIME_SERVICES);
                                    setSearchText(String(chainId));
                                }}
                            >
                                Follow this request
                            </ActionButton>
                        </Tooltip>
                    ) : null
                }
            >
                {opened ? <RuntimeLogDetails entry={opened} /> : null}
            </LogDrawer>
        </>
    );
};

export default RuntimeLogs;
