'use client';

import './Tabs.scss';

import { useEffect, useLayoutEffect, useRef } from 'react';

/**
 * Tab row. `variant="underline"` (default) draws a line under the active tab;
 * `variant="pill"` puts the tabs on a shared tinted track and fills the active
 * one.
 */
const Tabs = ({
    items,
    activeKey,
    onChange,
    label,
    className = '',
    variant = 'underline',
}: any) => {
    const barRef = useRef<any>(null);
    const tabsRef = useRef<any[]>([]);

    const activeIndex = Math.max(
        0,
        items.findIndex((item: any) => item.key === activeKey),
    );

    // Keeps the active tab in view when the row scrolls sideways.
    useLayoutEffect(() => {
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
    }, [activeIndex, items]);

    useEffect(() => {
        const bar = barRef.current;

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
            bar?.removeEventListener('scroll', lockVertical);
            bar?.removeEventListener('wheel', onWheel);
        };
    }, []);

    return (
        <div
            ref={barRef}
            className={`tabs tabs_${variant} ${className}`.trim()}
            role="tablist"
            aria-label={label}
        >
            {items.map((item: any, index: number) => (
                <button
                    key={item.key}
                    ref={(element: any) => {
                        tabsRef.current[index] = element;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={item.key === activeKey}
                    className={`tabs_tab${
                        item.key === activeKey ? ' tabs_tab_active' : ''
                    }`}
                    onClick={() => onChange?.(item.key)}
                >
                    {item.icon}
                    <span>{item.title}</span>
                    {item.dot ? (
                        <i className="tabs_tab_dot" aria-hidden="true" />
                    ) : null}
                </button>
            ))}
        </div>
    );
};

export default Tabs;
