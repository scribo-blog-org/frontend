import { useCallback, useEffect, useRef, type RefObject } from 'react';

// How long to wait for the scroll to start, and how long without scroll events
// means it is over (`scrollend` is missing in older Safari).
const START_MS = 2000;
const IDLE_MS = 300;

/**
 * Smoothly scrolls the page to the top of the feed. The column keeps its height
 * on the way: a shorter list arriving meanwhile would otherwise cut the scroll
 * short and drag the sticky tabs off the screen.
 */
export function useFeedRewind(columnRef: RefObject<HTMLElement | null>) {
    const releaseRef = useRef<(() => void) | null>(null);

    useEffect(() => () => releaseRef.current?.(), []);

    return useCallback(() => {
        const column = columnRef.current;
        const scroller = column?.closest<HTMLElement>('.app-shell_content');

        if (!column || !scroller || scroller.scrollTop <= 0) {
            return;
        }

        releaseRef.current?.();

        const from = scroller.scrollTop;
        let timer = 0;
        const release = () => {
            window.clearTimeout(timer);
            scroller.removeEventListener('scroll', onScroll);
            scroller.style.overflowAnchor = '';
            column.style.minHeight = '';
            releaseRef.current = null;
        };
        const onScroll = () => {
            // A late event of an earlier scroll: this one hasn't moved yet.
            if (scroller.scrollTop >= from) {
                return;
            }

            if (scroller.scrollTop <= 0) {
                release();
                return;
            }

            window.clearTimeout(timer);
            timer = window.setTimeout(release, IDLE_MS);
        };

        releaseRef.current = release;
        column.style.minHeight = `${column.offsetHeight}px`;
        scroller.style.overflowAnchor = 'none';
        scroller.addEventListener('scroll', onScroll, { passive: true });
        timer = window.setTimeout(release, START_MS);

        scroller.scrollTo({
            top: 0,
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)')
                .matches
                ? 'instant'
                : 'smooth',
        });
    }, [columnRef]);
}
