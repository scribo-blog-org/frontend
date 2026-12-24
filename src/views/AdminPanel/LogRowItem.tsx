'use client';

import { useEffect, useRef, type ReactNode } from 'react';

type LogRowItemProps = {
    level: string;
    className?: string;
    selected: boolean;
    onOpen: () => void;
    children: ReactNode;
};

/**
 * Row of a log. A match in something the row does not show is marked in the
 * drawer only.
 */
export const LogRowItem = ({
    level,
    className = '',
    selected,
    onOpen,
    children,
}: LogRowItemProps) => {
    const rowRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (selected) {
            rowRef.current?.scrollIntoView({
                block: 'nearest',
                behavior: 'smooth',
            });
        }
    }, [selected]);

    return (
        <div className={`log_item${selected ? ' log_item_open' : ''}`}>
            <div
                ref={rowRef}
                className={`log_row log_row_level_${level} ${className}`.trim()}
                role="button"
                tabIndex={0}
                aria-haspopup="dialog"
                onClick={(event) => {
                    const target = event.target as Element;

                    // Menus of the people and posts open over the row.
                    if (
                        event.currentTarget.contains(target) &&
                        !target.closest('.log_entity:not(.log_entity_muted)')
                    ) {
                        onOpen();
                    }
                }}
                onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onOpen();
                    }
                }}
            >
                {children}
            </div>
        </div>
    );
};
