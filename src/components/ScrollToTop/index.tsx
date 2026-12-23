'use client';

import { useEffect, useLayoutEffect } from 'react';
import { useLocation } from '@/navigation';

import { isReturningToFeed, settleNavigation } from '../../utils/feedMemory';
import { scrollToTop } from '../../utils/navigation';

const ScrollToTop = () => {
    const location = useLocation();

    // A feed opened by the back button restores its own position.
    useLayoutEffect(() => {
        settleNavigation(location.key);

        if (isReturningToFeed(location.key)) {
            return;
        }

        scrollToTop();
    }, [location.pathname, location.key]);

    useEffect(() => {
        if (isReturningToFeed(location.key)) {
            return;
        }

        const frame = requestAnimationFrame(() => {
            scrollToTop();
        });

        return () => cancelAnimationFrame(frame);
    }, [location.pathname, location.key]);

    return null;
};

export default ScrollToTop;
