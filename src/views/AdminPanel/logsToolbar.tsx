'use client';

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
} from 'react';

import { useSearchParams } from '@/navigation';

export const LOG_VIEWS = ['events', 'runtime'];
export const RUNTIME_SERVICES = ['backend', 'frontend', 'socket'];

export const SERVICE_LABELS: Record<string, string> = {
    backend: 'Backend',
    frontend: 'Frontend',
    socket: 'Socket',
};

const SEARCH_DELAY_MS = 250;

/** The one thing the events are about; `name` when it is already known. */
export type LogEntity = {
    type: string | null;
    id: string | null;
    name?: string;
};

export type LogsToolbar = {
    view: string;
    setView: (value: string) => void;
    services: string[];
    setServices: (value: string[]) => void;
    searchText: string;
    setSearchText: (value: string) => void;
    /** `searchText` once the typing pauses: what the logs are loaded by. */
    search: string;
    levelFilter: string;
    setLevelFilter: (value: string) => void;
    dateFrom: string;
    setDateFrom: (value: string) => void;
    dateTo: string;
    setDateTo: (value: string) => void;
    statusFilter: string;
    setStatusFilter: (value: string) => void;
    minMs: string;
    setMinMs: (value: string) => void;
    maxMs: string;
    setMaxMs: (value: string) => void;
    live: boolean;
    setLive: (value: boolean | ((prev: boolean) => boolean)) => void;
    typeFilter: string;
    setTypeFilter: (value: string) => void;
    entity: LogEntity;
    setEntity: (value: LogEntity) => void;
    /** Name of `entity` found in the loaded events. */
    entityName: string | undefined;
    setEntityName: (value: string | undefined) => void;
    busy: boolean;
    setBusy: (value: boolean) => void;
    reloadKey: number;
    requestReload: () => void;
};

const LogsToolbarContext = createContext<LogsToolbar | null>(null);

export const LogsToolbarProvider = LogsToolbarContext.Provider;

export const LEVEL_OPTIONS = [
    { value: 'error', name: 'Errors' },
    { value: 'warn', name: 'Warnings' },
    { value: 'info', name: 'Info' },
];

const LEVEL_NAMES = LEVEL_OPTIONS.map((option) => option.value);

export const levelValues = (level: string) =>
    level === 'all' ? [] : level.split(',');

export const levelFromValues = (values: string[]) =>
    values.length ? values.join(',') : 'all';

const levelParam = (value: string | null) => {
    const picked = (value === 'problems' ? 'error,warn' : (value ?? ''))
        .split(',')
        .filter((item) => LEVEL_NAMES.includes(item));

    return levelFromValues(LEVEL_NAMES.filter((item) => picked.includes(item)));
};

const MOMENT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

const momentParam = (value: string | null) =>
    value && MOMENT.test(value) ? value : '';

// numeric filters are kept as digit strings so the inputs stay editable
export const digitsOnly = (value: string) => value.replace(/\D/g, '');

const numberParam = (value: string | null) => digitsOnly(value ?? '');

const entityParam = (params: URLSearchParams): LogEntity => {
    const raw = params.get('filter');

    if (raw && raw.includes(':')) {
        const index = raw.indexOf(':');

        return { type: raw.slice(0, index), id: raw.slice(index + 1) };
    }

    const user = params.get('user');

    return user ? { type: 'user', id: user } : { type: null, id: null };
};

export const useLogsToolbarState = (): LogsToolbar => {
    const [params] = useSearchParams();
    const [view, setView] = useState<string>(() => {
        const value = params.get('view') ?? '';

        return LOG_VIEWS.includes(value) ? value : 'events';
    });
    const [services, setServices] = useState<string[]>(() => {
        const picked = (params.get('services') ?? '')
            .split(',')
            .filter((item) => RUNTIME_SERVICES.includes(item));

        return picked.length ? picked : RUNTIME_SERVICES;
    });
    const [searchText, setSearchText] = useState<string>(
        () => params.get('q') ?? '',
    );
    const [levelFilter, setLevelFilter] = useState<string>(() =>
        levelParam(params.get('level')),
    );
    const [dateFrom, setDateFrom] = useState<string>(() =>
        momentParam(params.get('from')),
    );
    const [dateTo, setDateTo] = useState<string>(() =>
        momentParam(params.get('to')),
    );
    const [statusFilter, setStatusFilter] = useState<string>(() =>
        numberParam(params.get('status')),
    );
    const [minMs, setMinMs] = useState<string>(() =>
        numberParam(params.get('min_ms')),
    );
    const [maxMs, setMaxMs] = useState<string>(() =>
        numberParam(params.get('max_ms')),
    );
    const [live, setLive] = useState<boolean>(() => params.get('live') === '1');
    const [typeFilter, setTypeFilter] = useState<string>(
        () => params.get('type') ?? 'all',
    );
    const [entity, setEntity] = useState<LogEntity>(() => entityParam(params));
    const [entityName, setEntityName] = useState<string | undefined>();
    const [busy, setBusy] = useState<boolean>(false);
    const [reloadKey, setReloadKey] = useState<number>(0);
    const requestReload = useCallback(
        () => setReloadKey((value) => value + 1),
        [],
    );
    const [search, setSearch] = useState<string>(() => searchText.trim());

    useEffect(() => {
        const timer = setTimeout(
            () => setSearch(searchText.trim()),
            SEARCH_DELAY_MS,
        );

        return () => clearTimeout(timer);
    }, [searchText]);

    useEffect(() => {
        const url = new URL(window.location.href);
        const query = url.searchParams;
        const write = (key: string, value: string, fallback = '') => {
            if (value && value !== fallback) {
                query.set(key, value);
            } else {
                query.delete(key);
            }
        };

        write('view', view, 'events');
        write(
            'services',
            services.length === RUNTIME_SERVICES.length
                ? ''
                : services.join(','),
        );
        query.delete('source');
        write('q', searchText);
        write('level', levelFilter, 'all');
        write('from', dateFrom);
        write('to', dateTo);
        write('status', statusFilter);
        write('min_ms', minMs);
        write('max_ms', maxMs);
        write('live', live ? '1' : '');
        write('type', typeFilter, 'all');
        write(
            'filter',
            entity.type && entity.id ? `${entity.type}:${entity.id}` : '',
        );
        query.delete('user');

        const search = query.toString();
        const next = `${url.pathname}${search ? `?${search}` : ''}${url.hash}`;
        const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;

        if (next !== current) {
            window.history.replaceState(window.history.state, '', next);
        }
    }, [
        view,
        services,
        searchText,
        levelFilter,
        dateFrom,
        dateTo,
        statusFilter,
        minMs,
        maxMs,
        live,
        typeFilter,
        entity,
    ]);

    return {
        view,
        setView,
        services,
        setServices,
        searchText,
        setSearchText,
        levelFilter,
        setLevelFilter,
        dateFrom,
        setDateFrom,
        dateTo,
        setDateTo,
        statusFilter,
        setStatusFilter,
        minMs,
        setMinMs,
        maxMs,
        setMaxMs,
        live,
        setLive,
        typeFilter,
        setTypeFilter,
        entity,
        setEntity,
        search,
        entityName,
        setEntityName,
        busy,
        setBusy,
        reloadKey,
        requestReload,
    };
};

export const useLogsToolbar = (): LogsToolbar => {
    const value = useContext(LogsToolbarContext);

    if (!value) {
        throw new Error('useLogsToolbar needs LogsToolbarProvider');
    }

    return value;
};

/** Runs `reload` of the open log when the button in the bar is pressed. */
export const useReload = (reload: () => Promise<unknown>) => {
    const { reloadKey, setBusy } = useLogsToolbar();
    const seen = useRef(reloadKey);
    const reloadRef = useRef(reload);

    reloadRef.current = reload;

    useEffect(() => {
        if (seen.current === reloadKey) {
            return;
        }

        seen.current = reloadKey;
        setBusy(true);
        reloadRef.current().finally(() => setBusy(false));
    }, [reloadKey, setBusy]);
};
