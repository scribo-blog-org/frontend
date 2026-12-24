'use client';

import type { ReactNode } from 'react';

import CopyIcon from '../../../assets/svg/copy.svg';
import { useCopied } from '../CopyButton/useCopied';

import './CopyValue.scss';

type CopyValueProps = {
    text: string;
    /** Accessible name, e.g. "Copy the Record ID". */
    label: string;
    /** The value as it is shown; the text itself by default. */
    children?: ReactNode;
    /** Icon before the value. */
    icon?: ReactNode;
    /** The copy icon is always there, not only on hover. */
    iconShown?: boolean;
    className?: string;
    onCopied?: () => void;
    onError?: () => void;
};

/**
 * A value that copies itself: the whole of it is the button, and the small
 * icon after it turns into a drawn green tick. For actions with a label of
 * their own use CopyButton.
 */
const CopyValue = ({
    text,
    label,
    children = text,
    icon = null,
    iconShown = false,
    className = '',
    onCopied,
    onError,
}: CopyValueProps) => {
    const { copied, copy } = useCopied(text, { onCopied, onError });

    return (
        <button
            type="button"
            className={`copy_value${iconShown ? ' copy_value_icon_shown' : ''}${copied ? ' copy_value_copied' : ''} ${className}`.trim()}
            aria-label={label}
            onClick={copy}
        >
            {icon}
            <span className="copy_value_text">{children}</span>
            <span className="copy_value_mark" aria-hidden="true">
                <CopyIcon className="copy_value_icon" />
                <svg
                    className="copy_value_done"
                    viewBox="0 0 24 24"
                    fill="none"
                >
                    <path
                        d="M5 14L8.5 17.5L19 6.5"
                        pathLength={1}
                        stroke="currentColor"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                    />
                </svg>
            </span>
        </button>
    );
};

export default CopyValue;
