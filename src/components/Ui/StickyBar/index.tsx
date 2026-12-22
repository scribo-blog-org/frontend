'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

import './StickyBar.scss';

type StickyBarProps = {
    children: ReactNode;
    className?: string;
    as?: 'div' | 'header';
    /** Pinned to the top of the screen instead of sticking (phone top bar). */
    fixed?: boolean;
    /** On phones the bar scrolls away with the page. */
    desktopOnly?: boolean;
};

/**
 * The one bar the page scrolls under. It comes first on its page and spans the
 * whole panel; the right column starts below it (PageAside). Its padding is
 * pulled out of the layout: around the bar only the parent's gap counts. The
 * hairline shows up once something is under it.
 */
export default function StickyBar({
    children,
    className = '',
    as: Tag = 'div',
    fixed = false,
    desktopOnly = false,
}: StickyBarProps) {
    const ref = useRef<HTMLElement | null>(null);
    const [stuck, setStuck] = useState(false);

    useEffect(() => {
        const bar = ref.current;

        if (!bar) {
            return;
        }

        if (fixed) {
            const scroller = bar.closest<HTMLElement>('.app-shell_content');

            if (!scroller) {
                return;
            }

            const sync = () => setStuck(scroller.scrollTop > 0);

            sync();
            scroller.addEventListener('scroll', sync, { passive: true });

            return () => scroller.removeEventListener('scroll', sync);
        }

        // The bar sticks 1px above the edge of its scroller, so while stuck
        // its top row is clipped. Works for any scrolling parent.
        const observer = new IntersectionObserver(
            ([entry]) =>
                setStuck(
                    entry.isIntersecting &&
                        entry.intersectionRect.top -
                            entry.boundingClientRect.top >
                            0.5,
                ),
            { threshold: [0, 0.995, 1] },
        );

        observer.observe(bar);

        return () => observer.disconnect();
    }, [fixed]);

    const classes = [
        'sticky_bar',
        fixed ? 'sticky_bar_fixed' : '',
        desktopOnly ? 'sticky_bar_desktop' : '',
        stuck ? 'sticky_bar_stuck' : '',
        className,
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <Tag
            ref={(node: HTMLElement | null) => {
                ref.current = node;
            }}
            className={classes}
        >
            {children}
        </Tag>
    );
}
