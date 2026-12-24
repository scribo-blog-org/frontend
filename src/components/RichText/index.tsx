'use client';

import { Fragment } from 'react';
import { Link } from '@/navigation';

import Mention from '../Mention';
import { splitPlainRichParts } from '../../content/plainRichText';
import { splitMessageRichParts } from '../../utils/messageLinks';
import { hashtagSearchPath } from '../../utils/hashtags';

/** A tag, a mention or plain text with its line breaks. */
export const renderTextPart = (part: any, key: string | number) => {
    if (part.type === 'tag') {
        return (
            <Link
                key={key}
                className="hashtag"
                href={hashtagSearchPath(part.value)}
            >
                {part.value}
            </Link>
        );
    }

    if (part.type === 'mention') {
        return <Mention key={key} nick={part.nick} />;
    }

    return String(part.value)
        .split('\n')
        .map((line, lineIndex, lines) => (
            <Fragment key={`${key}-${lineIndex}`}>
                {line}
                {lineIndex < lines.length - 1 ? <br /> : null}
            </Fragment>
        ));
};

const RichText = ({
    text,
    className,
    id,
    as: Tag = 'p',
    linkify = false,
}: any) => {
    const parts = linkify
        ? splitMessageRichParts(text)
        : splitPlainRichParts(text);

    return (
        <Tag className={className} id={id}>
            {parts.map((part: any, index: any) => {
                if (part.type === 'link') {
                    return (
                        <a
                            key={`${part.value}-${index}`}
                            className="message_link"
                            href={part.value}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            {part.value}
                        </a>
                    );
                }

                return renderTextPart(part, index);
            })}
        </Tag>
    );
};

export default RichText;
