'use client';

import { useEffect, useRef, useState } from 'react';

const DURATION_MS = 700;

const easeOut = (progress: number) => 1 - (1 - progress) ** 4;

const prefersReducedMotion = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Glides from the value on screen to `target` whenever `target` changes, also
 * in the middle of a previous move. Objects must be memoized and `mix` stable.
 */
export function useTween<T>(
    target: T,
    initial: T,
    mix: (from: T, to: T, progress: number) => T,
): T {
    const [value, setValue] = useState<T>(initial);
    const shown = useRef<T>(initial);

    useEffect(() => {
        const from = shown.current;
        if (Object.is(from, target)) {
            return;
        }

        const duration = prefersReducedMotion() ? 0 : DURATION_MS;
        let started: number | null = null;
        let frame = 0;

        const step = (now: number) => {
            started ??= now;
            const progress = duration
                ? Math.min(1, (now - started) / duration)
                : 1;
            const next =
                progress === 1 ? target : mix(from, target, easeOut(progress));

            shown.current = next;
            setValue(() => next);

            if (progress < 1) {
                frame = requestAnimationFrame(step);
            }
        };

        frame = requestAnimationFrame(step);
        return () => cancelAnimationFrame(frame);
    }, [target, mix]);

    return value;
}

const mixNumbers = (from: number, to: number, progress: number) =>
    from + (to - from) * progress;

/** Counts up (or down) to `target`, starting from zero. */
export const useTweenedNumber = (target: number) =>
    useTween(target, 0, mixNumbers);
