'use client';

import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from '@/navigation';

import { handleSameRouteClick } from '../../utils/navigation';
import MainLogo from '../../assets/svg/full-logo-icon.svg';
import { FeedHeaderContext } from './context';
import FeedAside from '../../components/Discover';

import './FeedLayout.scss';

const MOBILE_QUERY = '(max-width: 768px)';

/**
 * Feed layout: on phones adds a top bar (logo + feed tabs) that stays in place
 * while the feed scrolls under it. Desktop renders children untouched.
 */
export default function FeedLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const location = useLocation();
    const [slot, setSlot] = useState<HTMLDivElement | null>(null);
    const [isMobile, setIsMobile] = useState(false);
    const [scrolled, setScrolled] = useState(false);

    useEffect(() => {
        const query = window.matchMedia(MOBILE_QUERY);
        const update = () => setIsMobile(query.matches);

        update();
        query.addEventListener('change', update);

        return () => query.removeEventListener('change', update);
    }, []);

    // Scrolled: the mobile top bar and the stuck desktop feed tabs show their
    // bottom hairline.
    useEffect(() => {
        const scroller =
            document.querySelector<HTMLElement>('.app-shell_content');

        if (!scroller) {
            return;
        }

        const sync = () => setScrolled(scroller.scrollTop > 0);

        sync();
        scroller.addEventListener('scroll', sync, { passive: true });

        return () => scroller.removeEventListener('scroll', sync);
    }, []);

    const value = useMemo(
        () => ({ tabsSlot: isMobile ? slot : null }),
        [isMobile, slot],
    );

    const barClassName = [
        'feed-layout_bar',
        isMobile && scrolled ? 'feed-layout_bar_scrolled' : '',
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <FeedHeaderContext.Provider value={value}>
            <div
                className={`feed-layout${scrolled ? ' feed-layout_scrolled' : ''}`}
            >
                <header className={barClassName}>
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
