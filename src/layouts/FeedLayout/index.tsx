'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from '@/navigation';

import { handleSameRouteClick } from '../../utils/navigation';
import MainLogo from '../../assets/svg/full-logo-icon.svg';
import { FeedHeaderContext } from './context';
import FeedAside from '../../components/Discover';

import './FeedLayout.scss';

const MOBILE_QUERY = '(max-width: 768px)';
const SCROLL_THRESHOLD = 8;

/**
 * Feed layout: on phones adds a sticky top bar (logo + feed tabs) that hides
 * while scrolling down and comes back on scroll up. Desktop renders children
 * untouched.
 */
export default function FeedLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const location = useLocation();
    const barRef = useRef<HTMLElement | null>(null);
    const [slot, setSlot] = useState<HTMLDivElement | null>(null);
    const [isMobile, setIsMobile] = useState(false);
    const [hidden, setHidden] = useState(false);
    const [scrolled, setScrolled] = useState(false);

    useEffect(() => {
        const query = window.matchMedia(MOBILE_QUERY);
        const update = () => setIsMobile(query.matches);

        update();
        query.addEventListener('change', update);

        return () => query.removeEventListener('change', update);
    }, []);

    useEffect(() => {
        if (!isMobile) {
            return;
        }

        const scroller =
            document.querySelector<HTMLElement>('.app-shell_content');

        if (!scroller) {
            return;
        }

        let anchor = scroller.scrollTop;

        // Scroll events already fire at most once per frame, and React skips
        // re-renders when the booleans don't change, so no extra throttling.
        const sync = () => {
            const y = Math.max(0, scroller.scrollTop);
            const barHeight = barRef.current?.offsetHeight || 0;

            setScrolled(y > 0);

            if (y <= barHeight) {
                setHidden(false);
                anchor = y;
                return;
            }

            const delta = y - anchor;

            if (Math.abs(delta) < SCROLL_THRESHOLD) {
                return;
            }

            setHidden(delta > 0);
            anchor = y;
        };

        sync();
        scroller.addEventListener('scroll', sync, { passive: true });

        return () => scroller.removeEventListener('scroll', sync);
    }, [isMobile]);

    const value = useMemo(
        () => ({ tabsSlot: isMobile ? slot : null }),
        [isMobile, slot],
    );

    const barClassName = [
        'feed-layout_bar',
        isMobile && hidden ? 'feed-layout_bar_hidden' : '',
        isMobile && scrolled ? 'feed-layout_bar_scrolled' : '',
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <FeedHeaderContext.Provider value={value}>
            <div className="feed-layout">
                <header
                    ref={barRef}
                    className={barClassName}
                    onFocusCapture={() => setHidden(false)}
                >
                    <Link
                        href="/"
                        className="feed-layout_logo"
                        aria-label="Scribo — home"
                        onClick={(event: any) =>
                            handleSameRouteClick(event, location.pathname, '/')
                        }
                    >
                        <MainLogo className="feed-layout_logo_icon" />
                    </Link>
                    <div className="feed-layout_tabs" ref={setSlot} />
                </header>
                <div className="feed-layout_content">{children}</div>
                <FeedAside />
            </div>
        </FeedHeaderContext.Provider>
    );
}
