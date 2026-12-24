'use client';

import { useEffect, useRef } from 'react';

import IconButton from '../../components/Ui/IconButton';
import { useLayer } from '../../components/Ui/layers';
import { useOverlayPresence } from '../../components/Ui/useOverlayEnter';

import InputField from '../../components/Ui/InputField';
import SearchIcon from '../../assets/svg/search.svg';
import CrossIcon from '../../assets/svg/cross-icon.svg';
import ChevronDownIcon from '../../assets/svg/chevron-down.svg';

const HIGHLIGHT = 'messages-search';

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
    version,
}: {
    needle: string;
    matchIds: string[];
    version: unknown;
}) {
    useEffect(() => {
        const api = highlightRegistry();

        if (!api) {
            return;
        }

        const clear = () => {
            api.registry.delete(HIGHLIGHT);
        };

        if (!needle || !matchIds.length) {
            clear();
            return;
        }

        const frame = requestAnimationFrame(() => {
            const ranges: Range[] = [];

            matchIds.forEach((id) => {
                const text = document.querySelector(
                    `#message_${CSS.escape(id)} .messages_text`,
                );

                if (!text) {
                    return;
                }

                ranges.push(...textRanges(text, needle));
            });

            api.registry.set(HIGHLIGHT, new api.HighlightCtor(...ranges));
        });

        return () => cancelAnimationFrame(frame);
    }, [needle, matchIds, version]);

    useEffect(
        () => () => {
            highlightRegistry()?.registry.delete(HIGHLIGHT);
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
            <InputField
                ref={inputRef}
                wrapperClassName="messages_search_field"
                rounded
                icon={<SearchIcon />}
                value={query}
                placeholder="Search in this chat"
                aria-label="Search in this chat"
                onChange={(event: any) => onQueryChange(event.target.value)}
                onKeyDown={(event: any) => {
                    if (event.key === 'Enter') {
                        event.preventDefault();
                        if (event.shiftKey) {
                            onNewer();
                        } else {
                            onOlder();
                        }
                    }
                }}
                end={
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
                }
            />
            <IconButton
                className="messages_search_older"
                label="Older match"
                disabled={!hasQuery || (!total && !hasMore)}
                onClick={onOlder}
            >
                <ChevronDownIcon />
            </IconButton>
            <IconButton
                label="Newer match"
                disabled={!hasQuery || position <= 1}
                onClick={onNewer}
            >
                <ChevronDownIcon />
            </IconButton>
            <IconButton label="Close search" onClick={onClose}>
                <CrossIcon />
            </IconButton>
        </div>
    );
}
