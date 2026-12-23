'use client';

import {
    createContext,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { Link } from '@/navigation';

import { Skeleton } from '../../../components/Ui/Skeleton';
import StickyBar from '../../../components/Ui/StickyBar';
import Tooltip from '../../../components/Ui/Tooltip';

import { useTween, useTweenedNumber } from '../../../hooks/useTween';
import {
    flatShape,
    heightAt,
    mixShapes,
    positionOf,
    shapeOf,
} from './chartShape';
import { deltaLabel, formatDay, formatHour, formatNumber } from './format';

const LoadingContext = createContext(false);

/** Cards and charts inside show skeletons while `loading`. */
export const LoadingBoundary = ({ loading, children }: any) => (
    <LoadingContext.Provider value={loading}>
        {children}
    </LoadingContext.Provider>
);

export const Loadable = ({ fallback, children }: any) =>
    useContext(LoadingContext) ? fallback : children;

export const ChartSkeleton = () => (
    <div className="analytics_chart_wrap">
        <Skeleton width={120} height={20} />
        <Skeleton height={200} />
    </div>
);

const BarsSkeleton = () => (
    <div className="analytics_bars">
        {[80, 65, 75, 50, 60].map((width, index) => (
            <div key={index} className="analytics_bars_skeleton">
                <Skeleton width={`${width}%`} height={12} />
                <Skeleton height={8} />
            </div>
        ))}
    </div>
);

/** Counts to the new value. Whole numbers stay whole on the way. */
const AnimatedNumber = ({ value, format = formatNumber }: any) => {
    const target = Number(value || 0);
    const shown = useTweenedNumber(target);

    return format(Number.isInteger(target) ? Math.round(shown) : shown);
};

export const TrendChart = ({
    series,
    keys,
    title,
    hourly = false,
    format = formatNumber,
}: any) => {
    const formatTick = hourly ? formatHour : formatDay;
    const [hover, setHover] = useState<any>(null);
    const [cursor, setCursor] = useState<any>(null);
    const wrapRef = useRef<any>(null);
    const [width, setWidth] = useState<number>(720);

    useEffect(() => {
        const element = wrapRef.current;
        if (!element) {
            return;
        }

        const measure = () =>
            setWidth(Math.max(240, Math.round(element.clientWidth)));
        measure();

        const observer = new ResizeObserver(measure);
        observer.observe(element);

        return () => observer.disconnect();
    }, []);

    const height = 200;
    const pad = { top: 12, right: 16, bottom: 28, left: 40 };
    const innerWidth = width - pad.left - pad.right;
    const innerHeight = height - pad.top - pad.bottom;

    const target = useMemo(
        () =>
            shapeOf(
                series,
                keys.map((item: any) => item.key),
            ),
        [series, keys],
    );
    const [start] = useState(() => flatShape(target));
    const shape = useTween(target, start, mixShapes);

    const moveCursor = (event: any) => {
        const rect = event.currentTarget.getBoundingClientRect();
        setCursor({
            x: event.clientX - rect.left,
            y: event.clientY - rect.top,
            w: rect.width,
            h: rect.height,
        });
    };

    const atX = (position: number) => pad.left + position * innerWidth;
    const atY = (share: number) => pad.top + innerHeight - share * innerHeight;
    const toX = (index: any) => atX(positionOf(index, series.length));
    const lineY = (key: string, index: number) =>
        atY(heightAt(shape, key, positionOf(index, series.length)));

    const polylines = keys.map((item: any) => ({
        ...item,
        points: shape.at
            .map(
                (position, index) =>
                    `${atX(position)},${atY(shape.lines[item.key][index])}`,
            )
            .join(' '),
    }));

    const areaPath = (() => {
        if (!series.length) {
            return '';
        }
        const first = polylines[0];
        const left = `${toX(0)},${atY(0)}`;
        const right = `${toX(series.length - 1)},${atY(0)}`;
        return `M ${left} L ${first.points} L ${right} Z`;
    })();

    const maxTicks = Math.max(2, Math.floor(innerWidth / 72));
    const tickStep = Math.ceil(series.length / maxTicks);
    const ticks = series.filter(
        (_: any, index: any) => (series.length - 1 - index) % tickStep === 0,
    );

    const ticksKey = `${series[0]?.date}-${series.length}`;
    const hitWidth = series.length ? innerWidth / series.length : innerWidth;
    const active = hover != null ? series[hover] : null;

    const tooltipStyle = cursor
        ? {
              left: cursor.x,
              top: cursor.y,
              transform: `translate(${cursor.x > cursor.w * 0.62 ? 'calc(-100% - 12px)' : '12px'}, ${
                  cursor.y > cursor.h * 0.7 ? 'calc(-100% - 8px)' : '8px'
              })`,
          }
        : undefined;

    return (
        <div
            ref={wrapRef}
            className="analytics_chart_wrap"
            onMouseMove={moveCursor}
            onMouseLeave={() => {
                setHover(null);
                setCursor(null);
            }}
        >
            {title || keys.length > 1 ? (
                <div className="analytics_chart_head">
                    {title ? (
                        <h4 className="analytics_block_title">{title}</h4>
                    ) : null}
                    {keys.length > 1 ? (
                        <div className="analytics_legend">
                            {keys.map((item: any) => (
                                <span
                                    className="analytics_legend_item"
                                    key={item.key}
                                >
                                    <span
                                        className="analytics_legend_swatch"
                                        style={{ background: item.color }}
                                    />
                                    {item.label}
                                </span>
                            ))}
                        </div>
                    ) : null}
                </div>
            ) : null}
            <svg
                className="analytics_chart"
                viewBox={`0 0 ${width} ${height}`}
                role="img"
            >
                {[0, 0.5, 1].map((share) => (
                    <g key={share}>
                        <line
                            className="analytics_chart_grid"
                            x1={pad.left}
                            y1={atY(share)}
                            x2={pad.left + innerWidth}
                            y2={atY(share)}
                        />
                        <text
                            className="analytics_chart_ytick"
                            x={pad.left - 8}
                            y={atY(share) + 3}
                            textAnchor="end"
                        >
                            {format(Math.round(shape.max * share))}
                        </text>
                    </g>
                ))}
                {areaPath ? (
                    <path
                        className="analytics_chart_area"
                        d={areaPath}
                        fill={keys[0]?.color}
                    />
                ) : null}
                {polylines.map((line: any) => (
                    <polyline
                        key={line.key}
                        className="analytics_chart_line"
                        points={line.points}
                        stroke={line.color}
                        fill="none"
                    />
                ))}
                {series.length && !active
                    ? keys.map((item: any) => (
                          <circle
                              key={`end-${item.key}`}
                              className="analytics_chart_end"
                              cx={toX(series.length - 1)}
                              cy={lineY(item.key, series.length - 1)}
                              r={3}
                              fill={item.color}
                          />
                      ))
                    : null}
                {active ? (
                    <g className="analytics_chart_hint">
                        <line
                            className="analytics_chart_guide"
                            x1={toX(hover)}
                            y1={pad.top}
                            x2={toX(hover)}
                            y2={pad.top + innerHeight}
                        />
                        {keys.map((item: any) => (
                            <circle
                                key={item.key}
                                className="analytics_chart_dot"
                                cx={toX(hover)}
                                cy={lineY(item.key, hover)}
                                r={4}
                                fill={item.color}
                            />
                        ))}
                    </g>
                ) : null}
                {series.map((point: any, index: any) => (
                    <rect
                        className="app-transition"
                        key={`hit-${point.date}`}
                        x={toX(index) - hitWidth / 2}
                        y={pad.top}
                        width={hitWidth}
                        height={innerHeight}
                        fill="transparent"
                        onMouseEnter={() => setHover(index)}
                    />
                ))}
                <g key={ticksKey} className="analytics_chart_ticks">
                    {ticks.map((point: any) => {
                        const index = series.indexOf(point);
                        return (
                            <text
                                key={point.date}
                                className="analytics_chart_tick"
                                x={toX(index)}
                                y={height - 8}
                                textAnchor={
                                    index === series.length - 1
                                        ? 'end'
                                        : index === 0
                                          ? 'start'
                                          : 'middle'
                                }
                            >
                                {formatTick(point.date)}
                            </text>
                        );
                    })}
                </g>
            </svg>
            {active && cursor ? (
                <div className="analytics_chart_tooltip" style={tooltipStyle}>
                    <p>{formatTick(active.date)}</p>
                    {keys.map((item: any) => (
                        <p key={item.key}>
                            {item.label}: {format(active[item.key])}
                        </p>
                    ))}
                </div>
            ) : null}
        </div>
    );
};

/** One line; the full text is in the tooltip when it does not fit. */
const BarLabel = ({ text, href, hashtag = false }: any) => {
    const [cut, setCut] = useState(false);

    const measure = (event: any) => {
        const element = event.currentTarget;
        setCut(element.scrollWidth > element.clientWidth);
    };

    const props = {
        className: `analytics_bars_label${hashtag ? ' hashtag' : ''}`,
        onMouseEnter: measure,
        onFocus: measure,
    };

    return (
        <Tooltip text={text} disabled={!cut} className="analytics_bars_tip">
            {href ? (
                <Link href={href} {...props}>
                    {text}
                </Link>
            ) : (
                <p {...props}>{text}</p>
            )}
        </Tooltip>
    );
};

const barValue = (item: any) =>
    item.count ?? item.visits ?? item.views_count ?? 0;

// Bars compare values: with one or two rows, or equal ones, they only say
// "everything is at the maximum".
const isComparable = (items: any[]) =>
    items.length > 2 &&
    items.some((item) => barValue(item) !== barValue(items[0]));

export const RankedBars = ({ items, empty, wideLabel }: any) => {
    const loading = useContext(LoadingContext);
    const maxValue = Math.max(1, ...items.map(barValue));
    const withBars = isComparable(items);

    if (loading) {
        return <BarsSkeleton />;
    }

    if (!items.length) {
        return (
            <p className="analytics_empty">
                {empty || 'No data for this period'}
            </p>
        );
    }

    return (
        <div
            className={`analytics_bars${wideLabel ? ' analytics_bars_wide' : ''}${withBars ? '' : ' analytics_bars_plain'}`}
        >
            {/* Keyed by place: a bar glides to the value now ranked there. */}
            {items.map((item: any, index: number) => {
                const label =
                    item.label ||
                    item.type ||
                    item.path ||
                    item.query ||
                    item.tag ||
                    item.title;
                const value = barValue(item);
                const note = item.note || null;

                return (
                    <div className="analytics_bars_row" key={index}>
                        <BarLabel
                            key={item.key || label}
                            text={label}
                            href={item.href}
                            hashtag={item.hashtag}
                        />
                        {withBars ? (
                            <div className="analytics_bars_track">
                                <div
                                    className="analytics_bars_fill"
                                    style={{
                                        width: `${Math.max(6, (value / maxValue) * 100)}%`,
                                    }}
                                />
                            </div>
                        ) : null}
                        <p className="analytics_bars_value">
                            <AnimatedNumber
                                value={value}
                                format={item.format}
                            />
                            {note ? <span> · {note}</span> : null}
                        </p>
                    </div>
                );
            })}
        </div>
    );
};

/** Big part of the dashboard; `aside` holds the controls that rule it. */
export const Section = ({ title, hint, aside, sticky, children }: any) => {
    const head = (
        <>
            <div className="analytics_section_copy">
                <h2 className="analytics_section_title">{title}</h2>
                {hint ? <p className="analytics_section_hint">{hint}</p> : null}
            </div>
            {aside}
        </>
    );

    return (
        <section className="analytics_section">
            {sticky ? (
                // The dates stay in sight as long as their numbers are.
                <StickyBar
                    as="header"
                    inline
                    desktopOnly
                    className="analytics_section_head"
                >
                    {head}
                </StickyBar>
            ) : (
                <header className="analytics_section_head">{head}</header>
            )}
            {children}
        </section>
    );
};

export const Group = ({ title, hint, children }: any) => (
    <section className="analytics_group">
        <div className="analytics_group_head">
            <h3 className="kicker">{title}</h3>
            {hint ? <p className="analytics_group_hint">{hint}</p> : null}
        </div>
        {children}
    </section>
);

export const Block = ({ title, hint, chart = false, children }: any) => (
    <section
        className={`analytics_block app-transition${chart ? ' analytics_block_chart' : ''}`}
    >
        {title ? <h4 className="analytics_block_title">{title}</h4> : null}
        {hint ? <p className="analytics_block_hint">{hint}</p> : null}
        {children}
    </section>
);

export const StatCard = ({
    label,
    value,
    format,
    previous,
    against,
    absolute = false,
    hint,
}: any) => {
    const loading = useContext(LoadingContext);

    if (loading) {
        return (
            <div className="analytics_stat">
                <p className="analytics_stat_label">{label}</p>
                <Skeleton width={72} height={28} />
                <Skeleton width={120} height={16} />
            </div>
        );
    }

    const delta =
        previous === undefined
            ? null
            : deltaLabel(value, previous, { against, absolute });

    return (
        <div className="analytics_stat app-transition">
            <p className="analytics_stat_label">{label}</p>
            <p className="analytics_stat_value">
                <AnimatedNumber value={value} format={format} />
            </p>
            {/* One line under the number: the change when known, else the hint. */}
            {delta ? (
                <p
                    key={delta.text}
                    className={`analytics_stat_delta analytics_stat_delta_${delta.tone}`}
                >
                    {delta.text}
                </p>
            ) : hint ? (
                <p key={hint} className="analytics_stat_hint">
                    {hint}
                </p>
            ) : null}
        </div>
    );
};
