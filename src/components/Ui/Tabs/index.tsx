'use client';

import './Tabs.scss';

import CountBadge from '../CountBadge';

import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';

/**
 * The one tab control of the kit, with a floating indicator.
 *
 * - `variant="underline"` (default): a line under the active tab, for page
 *   sections.
 * - `variant="segmented"`: tabs on a tinted track with a filled indicator,
 *   for switching a view or a period. `"pill"` is an old name for it.
 * - `fill`: tabs share the full width equally.
 *
 * Items: `{ key, title?, icon?, content?, label?, badge?, dot? }`. `content`
 * replaces the title with any node; `label` names an icon-only tab. Pass an
 * `activeKey` that matches no item to show none as active.
 */
const Tabs = ({
    items,
    activeKey,
    onChange,
    label,
    className = '',
    variant = 'underline',
    fill = false,
}: any) => {
    const barRef = useRef<any>(null);
    const tabsRef = useRef<any[]>([]);
    const [indicator, setIndicator] = useState<any>({ left: 0, width: 0 });
    // Until the first placement is painted the indicator does not animate, or
    // it would slide in from the first tab on every page load.
    const [placed, setPlaced] = useState(false);

    const look = variant === 'pill' ? 'segmented' : variant;
    const found = items.findIndex((item: any) => item.key === activeKey);
    const activeIndex = found === -1 && activeKey === undefined ? 0 : found;

    const updateIndicator = useCallback(() => {
        const button = tabsRef.current[activeIndex];

        if (!button) {
            setIndicator({ left: 0, width: 0 });
            return;
        }

        setIndicator({
            left: button.offsetLeft,
            width: button.offsetWidth,
        });
    }, [activeIndex]);

    const revealActiveTab = useCallback(() => {
        const bar = barRef.current;
        const button = tabsRef.current[activeIndex];

        if (!bar || !button) {
            return;
        }

        const target =
            button.offsetLeft - (bar.clientWidth - button.offsetWidth) / 2;

        bar.scrollTo({
            left: Math.max(0, target),
            top: 0,
        });
    }, [activeIndex]);

    useLayoutEffect(() => {
        updateIndicator();
        revealActiveTab();
    }, [updateIndicator, revealActiveTab, items]);

    useEffect(() => {
        if (placed || !indicator.width) {
            return;
        }

        const frame = requestAnimationFrame(() => setPlaced(true));

        return () => cancelAnimationFrame(frame);
    }, [placed, indicator.width]);

    useEffect(() => {
        window.addEventListener('resize', updateIndicator);

        const bar = barRef.current;
        const observer = bar
            ? new ResizeObserver(() => {
                  updateIndicator();
              })
            : null;

        if (bar && observer) {
            observer.observe(bar);
        }

        const lockVertical = () => {
            if (bar && bar.scrollTop !== 0) {
                bar.scrollTop = 0;
            }
        };

        const onWheel = (event: WheelEvent) => {
            if (!bar) {
                return;
            }

            const vertical = Math.abs(event.deltaY) > Math.abs(event.deltaX);

            if (!vertical || bar.scrollHeight <= bar.clientHeight) {
                return;
            }

            event.preventDefault();

            let parent = bar.parentElement;

            while (parent) {
                const style = getComputedStyle(parent);
                const canScroll = /(auto|scroll)/.test(style.overflowY);

                if (canScroll && parent.scrollHeight > parent.clientHeight) {
                    parent.scrollTop += event.deltaY;
                    break;
                }

                parent = parent.parentElement;
            }
        };

        bar?.addEventListener('scroll', lockVertical);
        bar?.addEventListener('wheel', onWheel, { passive: false });

        return () => {
            window.removeEventListener('resize', updateIndicator);
            observer?.disconnect();
            bar?.removeEventListener('scroll', lockVertical);
            bar?.removeEventListener('wheel', onWheel);
        };
    }, [updateIndicator]);

    return (
        <div
            ref={barRef}
            className={`tabs tabs_${look}${fill ? ' tabs_fill' : ''}${placed ? ' tabs_placed' : ''} ${className}`.trim()}
            role="tablist"
            aria-label={label}
        >
            <div
                className="tabs_indicator"
                style={{
                    width: indicator.width,
                    transform: `translateX(${indicator.left}px)`,
                    opacity: indicator.width > 0 ? 1 : 0,
                }}
            />
            {items.map((item: any, index: number) => (
                <button
                    key={item.key}
                    ref={(element: any) => {
                        tabsRef.current[index] = element;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={index === activeIndex}
                    aria-label={item.label}
                    className={`tabs_tab${
                        index === activeIndex ? ' tabs_tab_active' : ''
                    }`}
                    onClick={() => onChange?.(item.key)}
                >
                    {item.icon}
                    {item.title != null ? <span>{item.title}</span> : null}
                    {item.content}
                    <CountBadge value={item.badge} className="tabs_tab_badge" />
                    {item.dot ? (
                        <i className="tabs_tab_dot" aria-hidden="true" />
                    ) : null}
                </button>
            ))}
        </div>
    );
};

export default Tabs;
