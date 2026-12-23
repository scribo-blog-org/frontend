'use client';

import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import LinkIcon from '../../../assets/svg/link-icon.svg';
import { copyText } from '../../../utils/share';
import ActionButton from '../ActionButton';

import './CopyButton.scss';

const COPIED_MS = 2000;

type CopyButtonProps = {
    /** A function when the text is only known at the click. */
    text: string | (() => string);
    children?: ReactNode;
    copiedLabel?: string;
    icon?: ReactNode;
    size?: 'sm' | 'md';
    disabled?: boolean;
    className?: string;
    onError?: () => void;
};

/**
 * Copies `text` and turns green with a drawn tick for two seconds. Both labels
 * lie on top of each other, so the button never changes its width.
 */
const CopyButton = ({
    text,
    children = 'Copy',
    copiedLabel = 'Copied',
    icon = <LinkIcon />,
    size = 'md',
    disabled = false,
    className = '',
    onError,
}: CopyButtonProps) => {
    const [copied, setCopied] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    useEffect(() => () => clearTimeout(timer.current), []);

    const copy = async () => {
        try {
            await copyText(typeof text === 'function' ? text() : text);
        } catch (error) {
            console.error(error);
            onError?.();
            return;
        }

        clearTimeout(timer.current);
        setCopied(true);
        timer.current = setTimeout(() => setCopied(false), COPIED_MS);
    };

    return (
        <ActionButton
            size={size}
            disabled={disabled}
            className={`copy_button${copied ? ' copy_button_copied' : ''} ${className}`.trim()}
            onClick={copy}
        >
            <span className="copy_button_faces" aria-live="polite">
                <span className="copy_button_face" aria-hidden={copied}>
                    {icon}
                    {children}
                </span>
                <span
                    className="copy_button_face copy_button_done"
                    aria-hidden={!copied}
                >
                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                            d="M5 14L8.5 17.5L19 6.5"
                            pathLength={1}
                            stroke="currentColor"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                        />
                    </svg>
                    {copiedLabel}
                </span>
            </span>
        </ActionButton>
    );
};

export default CopyButton;
