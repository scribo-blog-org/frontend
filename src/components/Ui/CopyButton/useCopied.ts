'use client';

import { useEffect, useRef, useState } from 'react';

import { copyText } from '../../../utils/share';

const COPIED_MS = 2000;

/** Copies on call; `copied` stays true for two seconds after a success. */
export function useCopied(
    text: string | (() => string),
    { onCopied, onError }: { onCopied?: () => void; onError?: () => void } = {},
) {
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

        onCopied?.();
        clearTimeout(timer.current);
        setCopied(true);
        timer.current = setTimeout(() => setCopied(false), COPIED_MS);
    };

    return { copied, copy };
}
