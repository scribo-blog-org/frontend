'use client';

import { useSyncExternalStore } from 'react';

/**
 * Open state of the single command palette, so the sidebar hint, the search
 * field hint and the keyboard shortcut all drive the same instance.
 */
let open = false;
const listeners = new Set<() => void>();

const set = (next: boolean) => {
    if (open === next) {
        return;
    }

    open = next;
    listeners.forEach((listener) => listener());
};

export const openCommandPalette = () => set(true);
export const closeCommandPalette = () => set(false);
export const toggleCommandPalette = () => set(!open);

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

export function useCommandPaletteOpen() {
    return useSyncExternalStore(
        subscribe,
        () => open,
        () => false,
    );
}
