'use client';

import { useEffect, useMemo, useState } from 'react';

import { getLogEntities } from '../../api/logs.api';
import { PageToolbar } from '../../components/TabsPage/toolbar';
import ActionButton from '../../components/Ui/ActionButton';
import DateTimeField from '../../components/Ui/DateTimeField';
import MultiSelect, {
    type MultiSelectOption,
} from '../../components/Ui/MultiSelect';
import Tabs from '../../components/Ui/Tabs';

import CrossIcon from '../../assets/svg/cross-icon.svg';
import PauseIcon from '../../assets/svg/pause.svg';
import PlayIcon from '../../assets/svg/play.svg';
import RefreshIcon from '../../assets/svg/refresh.svg';

import { applyFilters, filterValues, numberOptions } from './logFilters';
import { roleLabel } from './adminRoles';
import {
    LEVEL_OPTIONS,
    RUNTIME_SERVICES,
    SERVICE_LABELS,
    useLogsToolbar,
} from './logsToolbar';
import { LOG_TYPES } from './logTypes';

const VIEW_ITEMS = [
    { key: 'events', title: 'Events' },
    { key: 'runtime', title: 'Runtime' },
];

const PLACEHOLDERS: Record<string, string> = {
    events: 'Search, or pick a level, event, user or post',
    runtime: 'Search, or pick a level, service, status code or duration',
};

const ENTITY_KINDS: Record<string, string> = {
    user: 'User',
    post: 'Post',
    conversation: 'Chat',
    support_request: 'Support request',
    role: 'Role',
    request: 'Request',
};

const LEVELS: MultiSelectOption[] = LEVEL_OPTIONS.map(({ value, name }) => ({
    value: `level:${value}`,
    label: name,
    hint: 'Level',
}));

const TYPES: MultiSelectOption[] = Object.entries(LOG_TYPES).map(
    ([value, config]) => ({
        value: `type:${value}`,
        label: config.title,
        hint: 'Event',
    }),
);

const SERVICES: MultiSelectOption[] = RUNTIME_SERVICES.map((value) => ({
    value: `service:${value}`,
    label: SERVICE_LABELS[value],
    hint: 'Service',
}));

const COMMON_NUMBERS = [
    ...numberOptions('500').slice(0, 1),
    ...numberOptions('404').slice(0, 1),
    ...numberOptions('1000').slice(0, 1),
];

const ENTITIES_DELAY_MS = 250;
const ENTITIES_LIMIT = 8;

/** Users, posts and chats of the log whose name has the typed text. */
const useEntityOptions = (text: string, enabled: boolean) => {
    const [found, setFound] = useState<{
        text: string;
        options: MultiSelectOption[];
    }>({ text: '', options: [] });
    const needle = enabled ? text.trim() : '';

    useEffect(() => {
        if (!needle) {
            return;
        }

        let cancelled = false;
        const timer = setTimeout(async () => {
            const result = await getLogEntities(needle, ENTITIES_LIMIT);

            if (!cancelled && result?.status) {
                setFound({
                    text: needle,
                    options: (result.data?.items || []).map((item: any) => ({
                        value: `${item.type}:${item.id}`,
                        label: item.name,
                        hint: item.deleted
                            ? `${ENTITY_KINDS[item.type]}, deleted`
                            : ENTITY_KINDS[item.type],
                    })),
                });
            }
        }, ENTITIES_DELAY_MS);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [needle]);

    // The previous answer stays while a longer text loads, minus what no
    // longer fits.
    return useMemo(
        () =>
            needle
                ? found.options.filter((option) =>
                      option.label.toLowerCase().includes(needle.toLowerCase()),
                  )
                : [],
        [needle, found],
    );
};

/**
 * Controls of the logs in the page's bar: which log it is, the period, and one
 * search line where every picked filter is a chip.
 */
const LogsBar = () => {
    const toolbar = useLogsToolbar();
    const {
        view,
        setView,
        searchText,
        setSearchText,
        dateFrom,
        setDateFrom,
        dateTo,
        setDateTo,
        live,
        setLive,
        busy,
        requestReload,
        entity,
        entityName,
    } = toolbar;
    const isEvents = view === 'events';
    const entities = useEntityOptions(searchText, isEvents);

    const options = useMemo(() => {
        const needle = searchText.trim().toLowerCase();
        const fixed = isEvents
            ? [...LEVELS, ...TYPES]
            : [...LEVELS, ...SERVICES, ...(needle ? [] : COMMON_NUMBERS)];

        return [
            ...(isEvents ? [] : numberOptions(needle)),
            ...entities,
            ...fixed.filter(
                (option) =>
                    option.label.toLowerCase().includes(needle) ||
                    option.hint?.toLowerCase() === needle,
            ),
        ];
    }, [searchText, isEvents, entities]);

    const value = filterValues(toolbar);

    // Chips are named here: filters also come from the address and from rows.
    const chips = value.map((id): MultiSelectOption => {
        const kind = id.slice(0, id.indexOf(':'));
        const rest = id.slice(kind.length + 1);
        const fixed = [...LEVELS, ...TYPES, ...SERVICES].find(
            (option) => option.value === id,
        );

        if (fixed) {
            return fixed;
        }

        if (['status', 'min', 'max'].includes(kind)) {
            return (
                numberOptions(rest).find((option) => option.value === id) ?? {
                    value: id,
                    label: `Status ${rest}`,
                }
            );
        }

        const name =
            kind === 'role'
                ? roleLabel(rest)
                : kind === 'request'
                  ? rest
                  : (entity.name ?? entityName);

        return {
            value: id,
            label: name
                ? `${ENTITY_KINDS[kind] ?? kind}: ${name}`
                : (ENTITY_KINDS[kind] ?? id),
        };
    });

    const active = Boolean(
        value.length || searchText.trim() || dateFrom || dateTo,
    );

    const reset = () => {
        applyFilters(toolbar, []);
        setSearchText('');
        setDateFrom('');
        setDateTo('');
    };

    return (
        <PageToolbar>
            <div className="logs_bar">
                <Tabs
                    label="Logs"
                    items={VIEW_ITEMS}
                    activeKey={view}
                    onChange={setView}
                />
                <div className="logs_bar_period">
                    <DateTimeField
                        label="From"
                        value={dateFrom}
                        max={dateTo || undefined}
                        defaultTime="00:00"
                        onChange={setDateFrom}
                    />
                    <DateTimeField
                        label="To"
                        align="right"
                        value={dateTo}
                        min={dateFrom || undefined}
                        defaultTime="23:59"
                        onChange={setDateTo}
                    />
                </div>
                <div className="logs_bar_actions">
                    <ActionButton
                        className={live ? 'logs_live_active' : ''}
                        aria-pressed={live}
                        onClick={() => setLive((current: boolean) => !current)}
                    >
                        {live ? <PauseIcon /> : <PlayIcon />}
                        Live
                    </ActionButton>
                    <ActionButton
                        onClick={requestReload}
                        isLoading={busy || live}
                        className="logs_reload"
                        aria-label="Reload"
                    >
                        <RefreshIcon />
                    </ActionButton>
                </div>
            </div>
            <div className="logs_bar_search">
                <MultiSelect
                    singleLine
                    external
                    options={options}
                    value={value}
                    chips={chips}
                    text={searchText}
                    onSearch={setSearchText}
                    maxLength={100}
                    placeholder={PLACEHOLDERS[view]}
                    onChange={(next, option) =>
                        applyFilters(toolbar, next, option)
                    }
                />
                {active ? (
                    <ActionButton variant="quiet" onClick={reset}>
                        <CrossIcon />
                        Reset
                    </ActionButton>
                ) : null}
            </div>
        </PageToolbar>
    );
};

export default LogsBar;
