'use client';

import {
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    type ReactNode,
} from 'react';

import Highlight, { useHighlight } from '../../components/Ui/Highlight';

import type { FieldMatch } from './logMatch';

export { findEventMatch, findRuntimeMatch } from './logMatch';

// A mark can sit in a text that ends in an ellipsis before it.
const isShown = (mark: Element, row: Element) => {
    const { left } = mark.getBoundingClientRect();

    for (
        let parent = mark.parentElement;
        parent && parent !== row;
        parent = parent.parentElement
    ) {
        if (left >= parent.getBoundingClientRect().right - 8) {
            return false;
        }
    }

    return true;
};

type LogRowItemProps = {
    level: string;
    className?: string;
    selected: boolean;
    onOpen: () => void;
    /** What the row is drawn from: a change looks for the match again. */
    watch: unknown[];
    findMatch: (query: string) => FieldMatch | null;
    children: ReactNode;
};

/**
 * Row of a log. When the search matched something the row does not show, a
 * line under it says which field it was.
 */
export const LogRowItem = ({
    level,
    className = '',
    selected,
    onOpen,
    watch,
    findMatch,
    children,
}: LogRowItemProps) => {
    const query = useHighlight();
    const rowRef = useRef<HTMLDivElement | null>(null);
    const [match, setMatch] = useState<FieldMatch | null>(null);

    useLayoutEffect(() => {
        const row = rowRef.current;

        if (!query || !row) {
            setMatch(null);
            return;
        }

        const shown = Array.from(row.querySelectorAll('mark')).some(
            (mark) => !mark.closest('.log_row_match') && isShown(mark, row),
        );

        setMatch(shown ? null : findMatch(query));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [query, ...watch]);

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
                {match ? (
                    <span className="log_row_match">
                        <span className="log_row_match_label">
                            {match.label}
                        </span>
                        <Highlight>{match.text}</Highlight>
                    </span>
                ) : null}
            </div>
        </div>
    );
};
