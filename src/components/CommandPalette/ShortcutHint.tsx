'use client';

import { useSyncExternalStore } from 'react';

import './ShortcutHint.scss';

const noop = () => () => {};

const detectMac = () =>
    /Mac|iPhone|iPad|iPod/i.test(
        (navigator as any).userAgentData?.platform || navigator.platform || '',
    );

/** True on Apple platforms; false during SSR so the first paint says Ctrl. */
export function useIsMac() {
    return useSyncExternalStore(noop, detectMac, () => false);
}

type ShortcutHintProps = {
    /** The key pressed with Cmd / Ctrl; omit for a plain key such as Esc. */
    keyName?: string;
    label?: string;
    className?: string;
    onClick?: (event: any) => void;
    title?: string;
};

/** Small keyboard chip: "⌘K" on macOS, "Ctrl K" elsewhere, or "Esc". */
export default function ShortcutHint({
    keyName,
    label,
    className = '',
    onClick,
    title,
}: ShortcutHintProps) {
    const isMac = useIsMac();
    const text = label ?? (isMac ? `⌘${keyName}` : `Ctrl ${keyName}`);

    return (
        <kbd
            className={`shortcut_hint${onClick ? ' shortcut_hint_clickable' : ''} ${className}`.trim()}
            onClick={onClick}
            title={title}
        >
            {text}
        </kbd>
    );
}
