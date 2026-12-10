'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * One stack for every overlay that can be dismissed: modals, drawers, popup
 * menus, dropdowns, flyouts, the command palette. The stack decides two
 * things together:
 *
 * - z-index: a layer opened later always sits above the ones under it, so a
 *   menu opened inside a drawer inside a modal is never hidden.
 * - Escape: only the top layer reacts, so one press closes one layer.
 */

const LAYER_BASE = 2000;
const LAYER_STEP = 10;

type Layer = {
    id: number;
    onEscape: () => void;
};

let seq = 0;
const stack: Layer[] = [];
const listeners = new Set<() => void>();

const notify = () => listeners.forEach((listener) => listener());

const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.isComposing) {
        return;
    }

    const top = stack[stack.length - 1];

    if (!top) {
        return;
    }

    event.preventDefault();
    event.stopImmediatePropagation();
    top.onEscape();
};

const push = (layer: Layer) => {
    if (stack.length === 0 && typeof window !== 'undefined') {
        window.addEventListener('keydown', handleKeyDown, true);
    }

    stack.push(layer);
    notify();
};

const remove = (id: number) => {
    const index = stack.findIndex((layer) => layer.id === id);

    if (index < 0) {
        return;
    }

    stack.splice(index, 1);

    if (stack.length === 0 && typeof window !== 'undefined') {
        window.removeEventListener('keydown', handleKeyDown, true);
    }

    notify();
};

export const layerZIndex = (position: number) =>
    LAYER_BASE + Math.max(0, position) * LAYER_STEP;

export const hasOpenLayers = () => stack.length > 0;

/**
 * Registers an overlay while `active` is true. Returns the z-index it should
 * use. `onEscape` may change between renders; the latest one is called.
 */
export function useLayer(active: boolean, onEscape?: () => void) {
    const escapeRef = useRef(onEscape);
    const [zIndex, setZIndex] = useState(LAYER_BASE);

    escapeRef.current = onEscape;

    useEffect(() => {
        if (!active) {
            return;
        }

        const id = ++seq;

        push({
            id,
            onEscape: () => escapeRef.current?.(),
        });

        const sync = () => {
            const position = stack.findIndex((layer) => layer.id === id);

            if (position >= 0) {
                setZIndex(layerZIndex(position));
            }
        };

        sync();
        listeners.add(sync);

        return () => {
            listeners.delete(sync);
            remove(id);
        };
    }, [active]);

    return zIndex;
}
