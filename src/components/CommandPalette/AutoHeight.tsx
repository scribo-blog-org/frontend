'use client';

import { useLayoutEffect, useRef, useState } from 'react';

type AutoHeightProps = {
    className?: string;
    children?: React.ReactNode;
    [key: string]: unknown;
};

/**
 * Animates its own height to the height of its content, so lists that grow or
 * shrink while results load glide instead of jumping. The transition itself
 * lives in the caller's CSS (`transition: height …`).
 */
export default function AutoHeight({
    className = '',
    children,
    ...rest
}: AutoHeightProps) {
    const innerRef = useRef<HTMLDivElement | null>(null);
    const [height, setHeight] = useState<number | undefined>(undefined);

    useLayoutEffect(() => {
        const inner = innerRef.current;

        if (!inner) {
            return;
        }

        const measure = () => setHeight(inner.offsetHeight);

        measure();

        if (typeof ResizeObserver === 'undefined') {
            return;
        }

        const observer = new ResizeObserver(measure);
        observer.observe(inner);

        return () => observer.disconnect();
    }, []);

    return (
        <div {...rest} className={className} style={{ height }}>
            <div ref={innerRef}>{children}</div>
        </div>
    );
}
