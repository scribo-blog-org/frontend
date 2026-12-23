'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

import { useLocation } from '@/navigation';
import { isReturningScrolled } from '../../../utils/feedMemory';

import './StickyBar.scss';

type StickyBarProps = {
    children: ReactNode;
    className?: string;
    as?: 'div' | 'header';
    /** Pinned to the top of the screen instead of sticking (phone top bar). */
    fixed?: boolean;
};

/**
 * The one bar the page scrolls under. It comes first on its page, at the very
 * top of the panel, and spans all of it; the right column starts below it
 * (PageAside). The hairline shows up once something is under it.
 */
export default function StickyBar({
    children,
    className = '',
    as: Tag = 'div',
    fixed = false,
}: StickyBarProps) {
    const ref = useRef<HTMLElement | null>(null);
    const { key } = useLocation();
    // A feed put back scrolled has the hairline from the first frame.
    const [stuck, setStuck] = useState(() => isReturningScrolled(key));

    useEffect(() => {
        const scroller =
            ref.current?.closest<HTMLElement>('.app-shell_content');

        if (!scroller) {
            return;
        }

        const sync = () => setStuck(scroller.scrollTop > 0);

        sync();
        scroller.addEventListener('scroll', sync, { passive: true });

        return () => scroller.removeEventListener('scroll', sync);
    }, []);

    const classes = [
        'sticky_bar',
        fixed ? 'sticky_bar_fixed' : '',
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
