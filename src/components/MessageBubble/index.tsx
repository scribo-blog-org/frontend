'use client';

import type { ReactNode } from 'react';

import MessageContent from '../MessageContent';
import MessageStatus from '../MessageStatus';

import './MessageBubble.scss';

export type MessageBubbleQuote = {
    author: ReactNode;
    text: ReactNode;
    deleted?: boolean;
};

type MessageBubbleProps = {
    text: string;
    time: ReactNode;
    own?: boolean;
    deleted?: boolean;
    edited?: boolean;
    /** Delivery status of an own message: sending, sent, read… */
    status?: string;
    /** The message this one replies to. */
    quote?: MessageBubbleQuote | null;
    onQuoteClick?: () => void;
    /** Re-measure the list when embeds (links, posts) change size. */
    onLayoutChange?: () => void;
    /** Reaction chips under the text. */
    reactions?: ReactNode;
};

/**
 * One chat message: optional reply quote, the text with its embeds, time,
 * "updated" and the delivery status, then the reactions. The chat keeps the
 * `messages_*` class names: search, selection and the context menu's lifted
 * copy find the bubble by them.
 */
export default function MessageBubble({
    text,
    time,
    own = false,
    deleted = false,
    edited = false,
    status,
    quote,
    onQuoteClick,
    onLayoutChange,
    reactions,
}: MessageBubbleProps) {
    const hasEmbeds = !deleted && /https?:\/\//.test(text || '');

    return (
        <div className="messages_bubble">
            {quote ? (
                quote.deleted ? (
                    <div className="messages_quote messages_quote_deleted app-transition">
                        <span className="messages_quote_author">
                            {quote.author}
                        </span>
                        <span className="messages_quote_text">
                            {quote.text}
                        </span>
                    </div>
                ) : (
                    <button
                        type="button"
                        className="messages_quote app-transition"
                        onClick={onQuoteClick}
                    >
                        <span className="messages_quote_author">
                            {quote.author}
                        </span>
                        <span className="messages_quote_text">
                            {quote.text}
                        </span>
                    </button>
                )
            ) : null}

            <div
                className={`messages_body${
                    hasEmbeds ? ' messages_body_with_post' : ''
                }`}
            >
                <MessageContent
                    text={text}
                    className="messages_text"
                    deleted={deleted}
                    onLayoutChange={onLayoutChange}
                />

                <div className="messages_meta">
                    <span className="messages_time">{time}</span>
                    {edited ? (
                        <span className="messages_edited">updated</span>
                    ) : null}
                    {own ? <MessageStatus status={status} /> : null}
                </div>
            </div>
            {reactions}
        </div>
    );
}
