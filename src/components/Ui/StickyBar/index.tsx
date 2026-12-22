'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

import './StickyBar.scss';

type StickyBarProps = {
    children: ReactNode;
    className?: string;
    as?: 'div' | 'header';
    /** Pinned to the top of the screen instead of sticking (phone top bar). */
    fixed?: boolean;
    /** Not the first thing on the page: sticks once the scroll gets to it. */
    inline?: boolean;
    /** On phones the bar scrolls away with the page. */
    desktopOnly?: boolean;
};

/**
 * The one bar the page scrolls under. It comes first on its page, at the very
 * top of the panel, and spans all of it; the right column starts below it
 * (PageAside). A bar further down the page is `inline`. The hairline shows up
 * once something is under it.
 */
export default function StickyBar({
    children,
    className = '',
    as: Tag = 'div',
    fixed = false,
    inline = false,
    desktopOnly = false,
}: StickyBarProps) {
    const ref = useRef<HTMLElement | null>(null);
    const [stuck, setStuck] = useState(false);

    useEffect(() => {
        const bar = ref.current;

        if (!bar) {
            return;
        }

        if (!inline) {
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
    }, [inline]);

    const classes = [
        'sticky_bar',
        fixed ? 'sticky_bar_fixed' : '',
        inline ? 'sticky_bar_inline' : '',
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
