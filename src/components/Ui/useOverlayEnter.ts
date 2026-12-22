'use client';

import { useEffect, useState } from 'react';

// --dur-panel plus the 60 ms the message menu's copy needs to hand over.
const OVERLAY_MS = 300;

function prefersReducedMotion() {
    return (
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
}

export function useOverlayPresence(active: any = true) {
    const [mounted, setMounted] = useState<any>(false);
    const [visible, setVisible] = useState<any>(false);

    useEffect(() => {
        if (!active) {
            setVisible(false);

            if (!mounted) {
                return;
            }

            const timer = window.setTimeout(
                () => setMounted(false),
                prefersReducedMotion() ? 0 : OVERLAY_MS,
            );

            return () => window.clearTimeout(timer);
        }

        // Count the frames only once the closed overlay is in the DOM. Started
        // earlier, they could outrun a slow render: the overlay was then
        // inserted already open, with nothing to animate from.
        if (!mounted) {
            setMounted(true);
            return;
        }

        let innerFrame = 0;
        const outerFrame = requestAnimationFrame(() => {
            innerFrame = requestAnimationFrame(() => setVisible(true));
        });

        return () => {
            cancelAnimationFrame(outerFrame);
            cancelAnimationFrame(innerFrame);
        };
    }, [active, mounted]);

    return { mounted, visible };
}

export function useOverlayEnter(active: any = true) {
    return useOverlayPresence(active).visible;
}
