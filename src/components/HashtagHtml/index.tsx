'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from '@/navigation';

import CopyIcon from '../../assets/svg/copy.svg';
import { hasCodeBlocks } from '../../content/codeBlocks';
import { enrichPostHtml } from '../../content/postHtml';
import { escapeHtml, linkifyHashtagsInHtml } from '../../utils/hashtags';
import Mention from '../Mention';
import CopyButton from '../Ui/CopyButton';

import '../../styles/codeTokens.scss';
import './HashtagHtml.scss';

function plainMarkup(html: unknown, text: unknown) {
    if (html) {
        return String(html);
    }

    if (text == null || text === '') {
        return '';
    }

    return escapeHtml(text).replace(/\n/g, '<br>');
}

type Highlighter = NonNullable<Parameters<typeof enrichPostHtml>[1]>;

let highlighter: Highlighter | null = null;

// Loaded only when a post with code is on the page.
async function loadHighlighter(): Promise<Highlighter> {
    const { codeTokenClass, highlightCode } =
        await import('../../content/codeHighlight');

    highlighter = (code, language) =>
        highlightCode(code, language).map(({ text, kind }) => ({
            text,
            className: kind && codeTokenClass(kind),
        }));
    return highlighter;
}

const readCode = (slot: Element) =>
    slot.closest('.code_block')?.querySelector('pre')?.textContent || '';

/** Finds the places in the written HTML that components render into. */
const findSlots = (root: HTMLElement | null, selector: string) => {
    const slots = Array.from(
        root?.querySelectorAll<HTMLElement>(selector) ?? [],
    );

    return (current: HTMLElement[]) =>
        current.length || slots.length ? slots : current;
};

const HashtagHtml = ({ html, text, className, as = 'div', id }: any) => {
    const navigate = useNavigate();
    const Tag = as;
    const ref = useRef<HTMLElement>(null);
    const [markup, setMarkup] = useState(() => plainMarkup(html, text));
    const [copySlots, setCopySlots] = useState<HTMLElement[]>([]);
    const [mentionSlots, setMentionSlots] = useState<HTMLElement[]>([]);

    useEffect(() => {
        if (html) {
            setMarkup(enrichPostHtml(html, highlighter));

            if (highlighter || !hasCodeBlocks(html)) {
                return;
            }

            let cancelled = false;
            loadHighlighter()
                .then((highlight) => {
                    if (!cancelled) {
                        setMarkup(enrichPostHtml(html, highlight));
                    }
                })
                .catch((error) => console.error(error));
            return () => {
                cancelled = true;
            };
        }

        if (text == null || text === '') {
            setMarkup('');
            return;
        }

        setMarkup(
            linkifyHashtagsInHtml(escapeHtml(text).replace(/\n/g, '<br>')),
        );
    }, [html, text]);

    // The same object until the markup changes: with a new one React writes the
    // HTML again and what is rendered into it is lost.
    const content = useMemo(() => ({ __html: markup }), [markup]);

    useLayoutEffect(() => {
        setCopySlots(findSlots(ref.current, '.code_block_action'));
        setMentionSlots(findSlots(ref.current, '.mention_slot'));
    }, [content]);

    return (
        <>
            <Tag
                ref={ref}
                id={id}
                className={`rich_html ${className || ''}`.trim()}
                dangerouslySetInnerHTML={content}
                onClick={(event: any) => {
                    const link = event.target.closest('a.hashtag');
                    if (
                        !link ||
                        event.defaultPrevented ||
                        event.metaKey ||
                        event.ctrlKey
                    ) {
                        return;
                    }
                    const href = link.getAttribute('href');
                    if (!href?.startsWith('/')) {
                        return;
                    }
                    event.preventDefault();
                    navigate(href);
                }}
            />
            {mentionSlots.map((slot, index) =>
                createPortal(
                    <Mention nick={slot.dataset.nick ?? ''} />,
                    slot,
                    `mention-${index}`,
                ),
            )}
            {copySlots.map((slot, index) =>
                createPortal(
                    <CopyButton
                        size="sm"
                        icon={<CopyIcon />}
                        text={() => readCode(slot)}
                    />,
                    slot,
                    String(index),
                ),
            )}
        </>
    );
};

export default HashtagHtml;
