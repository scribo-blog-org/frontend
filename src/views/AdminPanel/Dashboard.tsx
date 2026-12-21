'use client';

import { useContext, useEffect, useMemo, useState } from 'react';

import { AppContext } from '@/providers/AppProviders';
import { getDashboard } from '../../api/analytics.api';
import { hashtagSearchPath } from '../../utils/hashtags';

import Tabs from '../../components/Ui/Tabs';
import DateTimeField from '../../components/Ui/DateTimeField';
import { useSlow } from '../../hooks/useSlow';

import {
    Block,
    ChartSkeleton,
    Group,
    Loadable,
    LoadingBoundary,
    RankedBars,
    Section,
    StatCard,
    TrendChart,
} from './DashboardParts/parts';
import {
    addDays,
    formatMs,
    formatNumber,
    formatPercent,
    routeLabel,
    toDayKey,
} from './DashboardParts/format';

import './Dashboard.scss';

const PERIODS = [
    { key: '24h', title: '24 hours', back: 1 },
    { key: '7', title: '7 days', back: 6 },
    { key: '30', title: '30 days', back: 29 },
];

const TRAFFIC_KEYS = [
    { key: 'visits', label: 'All visits', color: 'var(--accent-blue)' },
    { key: 'signed_in', label: 'Signed in', color: 'var(--warning)' },
];

const TIMING_KEYS = [
    { key: 'avg_ms', label: 'Total', color: 'var(--accent-blue)' },
    {
        key: 'db_ms',
        label: 'Waiting for the database',
        color: 'var(--warning)',
    },
];

const againstLabel = (period: any) => {
    if (!period) {
        return 'period';
    }
    if (period.granularity === 'hour') {
        return '24 hours';
    }
    const days = Number(period.days) || 0;
    return days === 1 ? 'day' : `${days} days`;
};

const DEFAULT_RETENTION_DAYS = 70;

const placeRows = (items: any[] = []) =>
    items.map((item: any) => ({
        key: item.label,
        label: item.label,
        count: item.count,
        note: formatPercent(item.share),
    }));

const DashboardPage = () => {
    const { showToast } = useContext(AppContext);
    const today = toDayKey(new Date());

    const [period, setPeriod] = useState<string>('7');
    const [from, setFrom] = useState<string>(addDays(today, -6));
    const [to, setTo] = useState<string>(today);
    const [data, setData] = useState<any>(null);
    const [isLoading, setIsLoading] = useState<boolean>(true);

    const retention = data?.period?.retention_days ?? DEFAULT_RETENTION_DAYS;
    const earliest = addDays(today, -(retention - 1));

    const pickPeriod = (index: number) => {
        const preset = PERIODS[index];
        setPeriod(preset.key);
        setFrom(addDays(today, -preset.back));
        setTo(today);
    };

    const pickFrom = (value: string) => {
        setPeriod('custom');
        setFrom(value);
    };

    const pickTo = (value: string) => {
        setPeriod('custom');
        setTo(value);
    };

    const rangeError = useMemo(() => {
        if (period !== 'custom') {
            return null;
        }
        if (!from || !to) {
            return 'Pick both dates';
        }
        if (from > to) {
            return 'The start is after the end';
        }
        if (from < earliest) {
            return `Only the last ${retention} days are kept`;
        }
        if (from > today) {
            return 'The period is in the future';
        }
        return null;
    }, [period, from, to, earliest, today, retention]);

    const skip = Boolean(rangeError);
    const requestKey = period === 'custom' ? `custom:${from}:${to}` : period;

    useEffect(() => {
        if (skip) {
            return;
        }

        let cancelled = false;

        const load = async () => {
            setIsLoading(true);
            const result = await getDashboard({ period, from, to });

            if (cancelled) {
                return;
            }

            if (!result?.status) {
                showToast({
                    type: 'error',
                    message: result?.message || 'Could not load analytics',
                });
                setIsLoading(false);
                return;
            }

            setData(result.data);
            setIsLoading(false);
        };

        load();

        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [requestKey, skip, showToast]);

    const hourly = data?.period?.granularity === 'hour';
    const traffic = data?.traffic || {};
    const people = data?.people || {};
    const content = data?.content || {};
    const places = data?.places || {};
    const performance = data?.performance || {};
    const overview = data?.overview || {};

    const slowest = useMemo(
        () =>
            (data?.performance?.slowest || []).map((item: any) => ({
                key: item.route,
                label: routeLabel(item.route),
                count: item.avg_ms,
                format: formatMs,
                note: `p95 ${formatMs(item.p95_ms)} · DB ${formatMs(item.db_avg_ms)}`,
            })),
        [data],
    );
    const heaviest = useMemo(
        () =>
            (data?.performance?.heaviest || []).map((item: any) => ({
                key: item.route,
                label: routeLabel(item.route),
                count: item.total_ms,
                format: formatMs,
                note: `${formatNumber(item.requests)} requests · avg ${formatMs(item.avg_ms)}`,
            })),
        [data],
    );
    const topPosts = useMemo(
        () =>
            (data?.overview?.top_posts || []).map((item: any) => ({
                key: String(item._id),
                title: item.title,
                count: item.views_count || 0,
                href: `/posts/${item._id}`,
            })),
        [data],
    );
    const topHashtags = useMemo(
        () =>
            (data?.overview?.top_hashtags || []).map((item: any) => ({
                key: item.tag,
                tag: item.tag,
                count: item.uses || 0,
                href: hashtagSearchPath(item.tag),
                hashtag: true,
            })),
        [data],
    );

    const hasTimings = Number(performance.requests || 0) > 0;
    const ownTime = Math.max(
        0,
        Number(performance.avg_ms || 0) - Number(performance.db_avg_ms || 0),
    );
    const periodIndex = PERIODS.findIndex((item) => item.key === period);
    // Follows the loaded data, not the pickers, so the label never describes
    // numbers that have not arrived yet.
    const against = againstLabel(data?.period);

    // Numbers on screen stay until the answer turns out to be slow.
    const isSlow = useSlow(isLoading);
    const pending = !data || isSlow;

    return (
        <div className="analytics">
            <Section
                title="All time"
                hint="Totals since the start. The dates below do not change them."
            >
                <LoadingBoundary loading={!data}>
                    <div className="analytics_stats">
                        <StatCard label="Users" value={overview.users} />
                        <StatCard label="Posts" value={overview.posts} />
                        <StatCard label="Comments" value={overview.comments} />
                        <StatCard
                            label="Likes"
                            value={overview.likes}
                            hint="On posts and comments"
                        />
                    </div>
                    <div className="analytics_grid">
                        <Block title="Top posts" hint="By total views">
                            <RankedBars
                                items={topPosts}
                                wideLabel
                                empty="No post views yet"
                            />
                        </Block>
                        <Block title="Top tags" hint="In posts and comments">
                            <RankedBars
                                items={topHashtags}
                                wideLabel
                                empty="This content has no tags yet"
                            />
                        </Block>
                    </div>
                </LoadingBoundary>
            </Section>

            <Section
                title="For the period"
                hint="Everything below follows these dates."
                sticky
                aside={
                    <div className="analytics_period">
                        <Tabs
                            variant="segmented"
                            label="Period"
                            items={PERIODS.map((item, index) => ({
                                key: index,
                                title: item.title,
                            }))}
                            activeKey={periodIndex}
                            onChange={pickPeriod}
                        />
                        <div className="analytics_period_dates">
                            <DateTimeField
                                withTime={false}
                                value={from}
                                min={earliest}
                                max={to || today}
                                clearable={false}
                                onChange={pickFrom}
                            />
                            <span className="analytics_period_dash">—</span>
                            <DateTimeField
                                withTime={false}
                                align="right"
                                value={to}
                                min={from || earliest}
                                max={today}
                                clearable={false}
                                onChange={pickTo}
                            />
                        </div>
                        {rangeError ? (
                            <p className="analytics_period_error">
                                {rangeError}
                            </p>
                        ) : null}
                    </div>
                }
            >
                <LoadingBoundary loading={pending}>
                    <div className="analytics_body" aria-busy={isLoading}>
                        <Group title="Traffic">
                            <div className="analytics_stats">
                                <StatCard
                                    label="Visits"
                                    value={traffic.visits}
                                    previous={traffic.visits_prev}
                                    against={against}
                                />
                                <StatCard
                                    label="Signed-in visits"
                                    value={traffic.signed_in_share}
                                    format={formatPercent}
                                    hint={`${formatNumber(traffic.signed_in)} of ${formatNumber(traffic.visits)}`}
                                />
                                <StatCard
                                    label="Active users"
                                    value={traffic.unique_signed_in}
                                    previous={traffic.unique_signed_in_prev}
                                    against={against}
                                    absolute
                                    hint="Different accounts that visited"
                                />
                                <StatCard
                                    label="New users"
                                    value={people.registered}
                                    hint={`${formatNumber(people.logins)} sign-ins`}
                                />
                            </div>
                            <Block chart>
                                <Loadable fallback={<ChartSkeleton />}>
                                    {traffic.series?.length ? (
                                        <TrendChart
                                            title={
                                                hourly
                                                    ? 'Visits by hour'
                                                    : 'Visits by day'
                                            }
                                            series={traffic.series}
                                            keys={TRAFFIC_KEYS}
                                            hourly={hourly}
                                        />
                                    ) : (
                                        <p className="analytics_empty">
                                            No visits in this period
                                        </p>
                                    )}
                                </Loadable>
                            </Block>
                        </Group>

                        <Group title="Users and content">
                            <div className="analytics_stats">
                                <StatCard
                                    label="Registrations"
                                    value={people.registered}
                                    previous={people.registered_prev}
                                    against={against}
                                    absolute
                                />
                                <StatCard
                                    label="Sign-ins"
                                    value={people.logins}
                                    previous={people.logins_prev}
                                    against={against}
                                />
                                <StatCard
                                    label="Posts"
                                    value={content.posts}
                                    previous={content.posts_prev}
                                    against={against}
                                />
                                <StatCard
                                    label="Comments"
                                    value={content.comments}
                                    previous={content.comments_prev}
                                    against={against}
                                />
                                <StatCard
                                    label="Post likes"
                                    value={content.likes}
                                    previous={content.likes_prev}
                                    against={against}
                                />
                            </div>
                        </Group>

                        <Group
                            title="Where visitors come from"
                            hint="Cities, by number of visits"
                        >
                            <Block>
                                <RankedBars
                                    items={placeRows(places.top)}
                                    wideLabel
                                    empty="No locations in this period"
                                />
                            </Block>
                            {places.unknown_visits && !pending ? (
                                <p className="analytics_group_note">
                                    {formatNumber(places.unknown_visits)} visits
                                    without a known location are not included
                                </p>
                            ) : null}
                        </Group>

                        <Group title="Response time">
                            {hasTimings || pending ? (
                                <>
                                    <div className="analytics_stats">
                                        <StatCard
                                            label="Typical wait"
                                            value={performance.p50_ms}
                                            format={formatMs}
                                            hint="Half of the requests are faster"
                                        />
                                        <StatCard
                                            label="Slow requests"
                                            value={performance.p95_ms}
                                            format={formatMs}
                                            hint="95% of requests are faster"
                                        />
                                        <StatCard
                                            label="Average"
                                            value={performance.avg_ms}
                                            format={formatMs}
                                            hint={`${formatMs(performance.db_avg_ms)} of it is waiting for the database (${formatPercent(performance.db_share)})`}
                                        />
                                        <StatCard
                                            label="Requests"
                                            value={performance.requests}
                                            hint={`Slowest took ${formatMs(performance.max_ms)}`}
                                        />
                                    </div>
                                    <Block chart>
                                        <Loadable fallback={<ChartSkeleton />}>
                                            <TrendChart
                                                title={
                                                    hourly
                                                        ? 'Average by hour'
                                                        : 'Average by day'
                                                }
                                                series={
                                                    performance.series || []
                                                }
                                                keys={TIMING_KEYS}
                                                hourly={hourly}
                                                format={formatMs}
                                            />
                                        </Loadable>
                                    </Block>
                                    <div className="analytics_grid">
                                        <Block
                                            title="Where users wait the longest"
                                            hint={
                                                pending
                                                    ? 'Average per request.'
                                                    : `Average per request. Own processing is about ${formatMs(ownTime)}, the rest is the database.`
                                            }
                                        >
                                            <RankedBars
                                                items={slowest}
                                                wideLabel
                                                empty="Not enough requests yet"
                                            />
                                        </Block>
                                        <Block
                                            title="Takes the most time overall"
                                            hint="Request count times average time"
                                        >
                                            <RankedBars
                                                items={heaviest}
                                                wideLabel
                                                empty="Not enough requests yet"
                                            />
                                        </Block>
                                    </div>
                                </>
                            ) : (
                                <Block>
                                    <p className="analytics_empty">
                                        No requests were measured in this period
                                    </p>
                                </Block>
                            )}
                        </Group>
                    </div>
                </LoadingBoundary>
            </Section>
        </div>
    );
};

export default DashboardPage;
