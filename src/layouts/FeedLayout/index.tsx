'use client';

import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from '@/navigation';

import { handleSameRouteClick } from '../../utils/navigation';
import MainLogo from '../../assets/svg/full-logo-icon.svg';
import { FeedHeaderContext } from './context';
import FeedAside from '../../components/Discover';
import StickyBar from '../../components/Ui/StickyBar';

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

    useEffect(() => {
        const query = window.matchMedia(MOBILE_QUERY);
        const update = () => setIsMobile(query.matches);

        update();
        query.addEventListener('change', update);

        return () => query.removeEventListener('change', update);
    }, []);

    const value = useMemo(
        () => ({ tabsSlot: isMobile ? slot : null }),
        [isMobile, slot],
    );

    return (
        <FeedHeaderContext.Provider value={value}>
            <div className="feed-layout">
                <StickyBar as="header" fixed className="feed-layout_bar">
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
                </StickyBar>
                <div className="feed-layout_content">{children}</div>
                <FeedAside />
            </div>
        </FeedHeaderContext.Provider>
    );
}
