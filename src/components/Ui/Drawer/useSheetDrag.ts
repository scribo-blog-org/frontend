import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    type PointerEvent,
    type RefObject,
} from 'react';

const SHEET_QUERY = '(max-width: 768px)';
// Let go past this share of the height, or flicked this fast (px per ms), the
// sheet closes; otherwise it goes back up.
const CLOSE_SHARE = 0.3;
const CLOSE_SPEED = 0.5;
// A finger that rested this long before letting go is not a flick.
const REST_MS = 100;
// `onClose` may keep the sheet open; after this it returns to its place.
const RETURN_MS = 100;

type Drag = {
    id: number;
    startY: number;
    offset: number;
    speed: number;
    lastY: number;
    lastTime: number;
};

/**
 * Pull-down-to-close for the phone version of the drawer. Spread the returned
 * handlers on the part of the panel that can be pulled.
 */
export function useSheetDrag({
    panelRef,
    backdropRef,
    visible,
    onClose,
}: {
    panelRef: RefObject<HTMLElement | null>;
    backdropRef: RefObject<HTMLElement | null>;
    visible: boolean;
    onClose: () => void;
}) {
    const drag = useRef<Drag | null>(null);
    const timer = useRef(0);

    // Hands the panel back to the stylesheet, which animates it from wherever
    // the finger left it.
    const release = useCallback(() => {
        window.clearTimeout(timer.current);
        drag.current = null;

        [panelRef.current, backdropRef.current].forEach((element) => {
            element?.style.removeProperty('transition');
            element?.style.removeProperty('transform');
            element?.style.removeProperty('opacity');
        });
    }, [panelRef, backdropRef]);

    useLayoutEffect(release, [visible, release]);
    useEffect(() => () => window.clearTimeout(timer.current), []);

    const onPointerDown = (event: PointerEvent<HTMLElement>) => {
        if (
            !visible ||
            drag.current ||
            event.button !== 0 ||
            (event.target as Element).closest('button, a') ||
            !window.matchMedia(SHEET_QUERY).matches
        ) {
            return;
        }

        window.clearTimeout(timer.current);
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = {
            id: event.pointerId,
            startY: event.clientY,
            offset: 0,
            speed: 0,
            lastY: event.clientY,
            lastTime: event.timeStamp,
        };
    };

    const onPointerMove = (event: PointerEvent<HTMLElement>) => {
        const current = drag.current;
        const panel = panelRef.current;

        if (!current || !panel || current.id !== event.pointerId) {
            return;
        }

        const elapsed = event.timeStamp - current.lastTime;

        if (elapsed > 0) {
            current.speed = (event.clientY - current.lastY) / elapsed;
            current.lastY = event.clientY;
            current.lastTime = event.timeStamp;
        }

        current.offset = Math.max(0, event.clientY - current.startY);
        panel.style.transition = 'none';
        panel.style.transform = `translateY(${current.offset}px)`;

        if (backdropRef.current) {
            backdropRef.current.style.transition = 'none';
            backdropRef.current.style.opacity = String(
                Math.max(0, 1 - current.offset / panel.offsetHeight),
            );
        }
    };

    const onPointerUp = (event: PointerEvent<HTMLElement>) => {
        const current = drag.current;
        const panel = panelRef.current;

        if (!current || !panel || current.id !== event.pointerId) {
            return;
        }

        const flicked =
            current.speed > CLOSE_SPEED &&
            event.timeStamp - current.lastTime < REST_MS;

        if (
            current.offset > 0 &&
            (flicked || current.offset > panel.offsetHeight * CLOSE_SHARE)
        ) {
            drag.current = null;
            timer.current = window.setTimeout(release, RETURN_MS);
            onClose();
            return;
        }

        release();
    };

    const onPointerCancel = (event: PointerEvent<HTMLElement>) => {
        if (drag.current?.id === event.pointerId) {
            release();
        }
    };

    return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel };
}
