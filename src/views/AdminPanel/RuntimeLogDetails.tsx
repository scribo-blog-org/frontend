'use client';

import Highlight from '../../components/Ui/Highlight';
import { Pill } from '../../components/Ui/Panel';

import {
    durationTone,
    formatDuration,
    statusTone,
    toneClass,
    type DetailRow,
} from './logFormat';
import { LogCard, LogStep, RawData } from './LogSteps';
import { TimingBreakdown } from './LogTiming';
import { LEVELS } from './logTypes';
import { formatMoment } from './DashboardParts/format';

type Row = DetailRow & { list?: string[] };

const splitList = (value: string) => {
    const parts = value.split(',');

    return parts.length > 1 && parts.every((part) => part && !/\s/.test(part))
        ? parts
        : null;
};

const queryRows = (query: unknown): Row[] =>
    query && typeof query === 'object'
        ? Object.entries(query as Record<string, string>).map(
              ([key, value]) => {
                  const list = splitList(String(value));

                  return {
                      label: key,
                      value: String(value),
                      mono: true,
                      ...(list ? { list } : {}),
                  };
              },
          )
        : [];

const SHOWN_ELSEWHERE = new Set([
    'method',
    'path',
    'status',
    'total_ms',
    'db_ms',
    'db_queries',
    'user',
    'request_id',
    'trace_id',
    'query',
    'error',
    'error_message',
    'stack',
]);

export const queryString = (query: unknown) => {
    if (!query || typeof query !== 'object') {
        return '';
    }

    const text = Object.entries(query as Record<string, string>)
        .map(([key, value]) => `${key}=${value}`)
        .join('&');

    return text ? `?${text}` : '';
};

const label = (key: string) => {
    const text = key.replace(/_/g, ' ');

    return text.charAt(0).toUpperCase() + text.slice(1);
};

const primitive = (value: unknown) =>
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean';

const RuntimeLogDetails = ({ entry }: any) => {
    const data = entry.data ?? {};
    const isRequest = Boolean(data.method && data.path && data.status);
    const requestId = data.request_id ? String(data.request_id) : null;
    const traceId = data.trace_id ? String(data.trace_id) : null;
    const duration = data.total_ms != null ? Number(data.total_ms) : null;
    const timing =
        duration !== null && data.db_ms != null
            ? {
                  total: duration,
                  db: Number(data.db_ms),
                  queries: Number(data.db_queries || 0),
              }
            : null;

    const errorObject =
        data.error && typeof data.error === 'object' ? data.error : null;
    const errorText =
        errorObject?.message ??
        (typeof data.error === 'string' ? data.error : null) ??
        data.error_message ??
        null;
    const stack = errorObject?.stack ?? data.stack ?? null;

    const request: Row[] = isRequest
        ? [
              { label: 'Method', value: String(data.method) },
              { label: 'Path', value: String(data.path), mono: true },
              {
                  label: 'Status',
                  value: String(data.status),
                  tone: statusTone(data.status),
              },
              ...(duration !== null
                  ? [
                        {
                            label: 'Duration',
                            value: formatDuration(duration),
                            tone: durationTone(duration),
                        },
                    ]
                  : []),
              ...(data.user
                  ? [{ label: 'User', value: String(data.user), mono: true }]
                  : []),
              ...(requestId
                  ? [
                        {
                            label: 'Request ID',
                            value: requestId,
                            mono: true,
                            copy: true,
                        },
                    ]
                  : []),
              ...(traceId && traceId !== requestId
                  ? [
                        {
                            label: 'Trace ID',
                            value: traceId,
                            mono: true,
                            copy: true,
                        },
                    ]
                  : []),
          ]
        : [];

    const query = queryRows(data.query);

    const facts: Row[] = [
        { label: 'Service', value: entry.service },
        {
            label: 'Level',
            value: LEVELS[entry.level as keyof typeof LEVELS],
            tone:
                entry.level === 'error'
                    ? 'danger'
                    : entry.level === 'warn'
                      ? 'warning'
                      : undefined,
        },
        { label: 'Message', value: entry.msg },
        ...Object.entries(data)
            .filter(
                ([key, value]) =>
                    !SHOWN_ELSEWHERE.has(key) &&
                    primitive(value) &&
                    value !== '',
            )
            .map(([key, value]) => ({
                label: label(key),
                value: String(value),
            })),
    ];

    return (
        <div className="log_details">
            {isRequest || entry.level !== 'info' ? (
                <div className="log_details_header">
                    {isRequest ? (
                        <>
                            <Pill mono>{data.method}</Pill>
                            <span className="log_details_path">
                                <Highlight>{data.path}</Highlight>
                            </span>
                        </>
                    ) : null}
                    {entry.level !== 'info' ? (
                        <Pill
                            tone={
                                entry.level === 'error' ? 'danger' : 'warning'
                            }
                        >
                            {LEVELS[entry.level as keyof typeof LEVELS]}
                        </Pill>
                    ) : null}
                    {isRequest ? (
                        <Pill tone={statusTone(data.status)}>
                            {data.status}
                        </Pill>
                    ) : null}
                    {isRequest && duration !== null ? (
                        <span
                            className={`log_details_took${toneClass(durationTone(duration))}`}
                        >
                            {formatDuration(duration)}
                        </span>
                    ) : null}
                </div>
            ) : null}

            <div className="log_steps">
                {request.length ? (
                    <LogStep
                        title="Request received"
                        meta={formatMoment(entry.ts)}
                    >
                        <LogCard rows={request} />
                    </LogStep>
                ) : null}

                {query.length ? (
                    <LogStep
                        title="Query parameters"
                        meta={`${query.length} ${query.length === 1 ? 'parameter' : 'parameters'}`}
                    >
                        <LogCard rows={query} />
                    </LogStep>
                ) : null}

                <LogStep
                    title="Entry"
                    meta={
                        request.length ? entry.service : formatMoment(entry.ts)
                    }
                >
                    <LogCard rows={facts} />
                </LogStep>

                {timing ? (
                    <LogStep
                        title="Timing"
                        meta={requestId ? `request ${requestId}` : undefined}
                    >
                        <TimingBreakdown timing={timing} />
                    </LogStep>
                ) : null}

                {errorText || stack ? (
                    <LogStep title="Error" tone="error">
                        <LogCard
                            rows={
                                errorText
                                    ? [{ label: 'Message', value: errorText }]
                                    : []
                            }
                        >
                            {stack ? (
                                <pre className="log_pre log_pre_error">
                                    <Highlight>{stack}</Highlight>
                                </pre>
                            ) : null}
                        </LogCard>
                    </LogStep>
                ) : null}
            </div>

            <RawData value={entry} />
        </div>
    );
};

export default RuntimeLogDetails;
