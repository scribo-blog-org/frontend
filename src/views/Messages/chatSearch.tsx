'use client';

import { useEffect, useRef } from 'react';

import { useLayer } from '../../components/Ui/layers';
import { useOverlayPresence } from '../../components/Ui/useOverlayEnter';

import SearchIcon from '../../assets/svg/search.svg';
import CrossIcon from '../../assets/svg/cross-icon.svg';
import ChevronDownIcon from '../../assets/svg/chevron-down.svg';

const HIGHLIGHT_ALL = 'messages-search';
const HIGHLIGHT_CURRENT = 'messages-search-current';

export const searchNeedle = (query: string) => query.trim().toLowerCase();

export const messageMatches = (message: any, needle: string) =>
    Boolean(needle) &&
    !message?.system_event &&
    !message?.deleted_at &&
    String(message?.text || '')
        .toLowerCase()
        .includes(needle);

const highlightRegistry = () => {
    const registry = (globalThis as any).CSS?.highlights;
    const HighlightCtor = (globalThis as any).Highlight;
    return registry && HighlightCtor ? { registry, HighlightCtor } : null;
};

const textRanges = (root: Element, needle: string) => {
    const ranges: Range[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();

    while (node) {
        const text = (node.nodeValue || '').toLowerCase();
        let index = text.indexOf(needle);

        while (index !== -1) {
            const range = document.createRange();
            range.setStart(node, index);
            range.setEnd(node, index + needle.length);
            ranges.push(range);
            index = text.indexOf(needle, index + needle.length);
        }

        node = walker.nextNode();
    }

    return ranges;
};

/**
 * Paints matches inside the rendered message texts with the CSS Custom
 * Highlight API, so the message rows (and their links, mentions, embeds)
 * render exactly as before. Browsers without it still get the ring on the
 * current message.
 */
export function useSearchHighlights({
    needle,
    matchIds,
    currentId,
    version,
}: {
    needle: string;
    matchIds: string[];
    currentId: string | null;
    version: unknown;
}) {
    useEffect(() => {
        const api = highlightRegistry();

        if (!api) {
            return;
        }

        const clear = () => {
            api.registry.delete(HIGHLIGHT_ALL);
            api.registry.delete(HIGHLIGHT_CURRENT);
        };

        if (!needle || !matchIds.length) {
            clear();
            return;
        }

        const frame = requestAnimationFrame(() => {
            const all: Range[] = [];
            const current: Range[] = [];

            matchIds.forEach((id) => {
                const text = document.querySelector(
                    `#message_${CSS.escape(id)} .messages_text`,
                );

                if (!text) {
                    return;
                }

                const ranges = textRanges(text, needle);
                (id === currentId ? current : all).push(...ranges);
            });

            api.registry.set(HIGHLIGHT_ALL, new api.HighlightCtor(...all));
            api.registry.set(
                HIGHLIGHT_CURRENT,
                new api.HighlightCtor(...current),
            );
        });

        return () => cancelAnimationFrame(frame);
    }, [needle, matchIds, currentId, version]);

    useEffect(
        () => () => {
            const api = highlightRegistry();
            api?.registry.delete(HIGHLIGHT_ALL);
            api?.registry.delete(HIGHLIGHT_CURRENT);
        },
        [],
    );
}

type ChatSearchBarProps = {
    open: boolean;
    query: string;
    onQueryChange: (value: string) => void;
    total: number;
    position: number;
    searching: boolean;
    hasMore: boolean;
    onOlder: () => void;
    onNewer: () => void;
    onClose: () => void;
};

/** Search field that slides over the chat header. */
export function ChatSearchBar({
    open,
    query,
    onQueryChange,
    total,
    position,
    searching,
    hasMore,
    onOlder,
    onNewer,
    onClose,
}: ChatSearchBarProps) {
    const { mounted, visible } = useOverlayPresence(open);
    const inputRef = useRef<HTMLInputElement | null>(null);

    useLayer(open, onClose);

    useEffect(() => {
        if (!open) {
            return;
        }

        const frame = requestAnimationFrame(() =>
            inputRef.current?.focus({ preventScroll: true }),
        );
        return () => cancelAnimationFrame(frame);
    }, [open]);

    if (!mounted) {
        return null;
    }

    const hasQuery = Boolean(query.trim());
    const status = !hasQuery
        ? ''
        : total
          ? `${position} of ${total}${hasMore ? '+' : ''}`
          : searching
            ? 'Searching…'
            : 'No results';

    return (
        <div
            className={`messages_search${visible ? ' messages_search_visible' : ''}`}
            role="search"
        >
            <label className="messages_search_field app-transition">
                <SearchIcon className="messages_search_icon" />
                <input
                    ref={inputRef}
                    className="messages_search_input"
                    value={query}
                    placeholder="Search in this chat"
                    aria-label="Search in this chat"
                    onChange={(event) => onQueryChange(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                            event.preventDefault();
                            if (event.shiftKey) {
                                onNewer();
                            } else {
                                onOlder();
                            }
                        }
                    }}
                />
                <span
                    className={`messages_search_status${
                        searching && hasQuery
                            ? ' messages_search_status_busy'
                            : ''
                    }`}
                    aria-live="polite"
                >
                    {status}
                </span>
            </label>
            <button
                type="button"
                className="messages_icon_button messages_search_older app-transition"
                aria-label="Older match"
                disabled={!hasQuery || (!total && !hasMore)}
                onClick={onOlder}
            >
                <ChevronDownIcon />
            </button>
            <button
                type="button"
                className="messages_icon_button app-transition"
                aria-label="Newer match"
                disabled={!hasQuery || position <= 1}
                onClick={onNewer}
            >
                <ChevronDownIcon />
            </button>
            <button
                type="button"
                className="messages_icon_button app-transition"
                aria-label="Close search"
                onClick={onClose}
            >
                <CrossIcon />
            </button>
        </div>
    );
}
