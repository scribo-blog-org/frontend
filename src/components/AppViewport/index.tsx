'use client';

import { useEffect } from 'react';

/**
 * Keeps `--app-height` equal to the part of the screen the user can see.
 * iOS Safari does not shrink the layout when the keyboard opens: it pans the
 * page instead, so 100% / 100dvh tall screens and overlays end up under the
 * keyboard with an empty band above it. Everything full-height reads this
 * variable, and the page is pinned back to the top.
 */
const AppViewport = () => {
    useEffect(() => {
        const viewport = window.visualViewport;

        if (!viewport) {
            return;
        }

        const root = document.documentElement;
        let frame = 0;

        const sync = () => {
            frame = 0;

            // Pinch zoom also shrinks the visual viewport; that is not less
            // room for the app, so it is left alone.
            if (viewport.scale > 1.01) {
                return;
            }

            root.style.setProperty(
                '--app-height',
                `${Math.round(viewport.height)}px`,
            );

            if (window.scrollY !== 0 || viewport.offsetTop !== 0) {
                window.scrollTo(0, 0);
            }
        };
        const schedule = () => {
            if (!frame) {
                frame = requestAnimationFrame(sync);
            }
        };

        sync();
        viewport.addEventListener('resize', schedule);
        viewport.addEventListener('scroll', schedule);

        return () => {
            cancelAnimationFrame(frame);
            viewport.removeEventListener('resize', schedule);
            viewport.removeEventListener('scroll', schedule);
            root.style.removeProperty('--app-height');
        };
    }, []);

    return null;
};

export default AppViewport;
