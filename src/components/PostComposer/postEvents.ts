'use client';

import { useEffect, useRef } from 'react';

export type PostSavedDetail = {
    mode: 'create' | 'edit';
    post: any;
};

const POST_SAVED_EVENT = 'scribo:post-saved';

/**
 * Lets any open list or page pick up a post that was just published or
 * edited, wherever the composer was opened from (modal or page).
 */
export function emitPostSaved(detail: PostSavedDetail) {
    if (typeof window === 'undefined' || !detail.post?._id) {
        return;
    }
    window.dispatchEvent(new CustomEvent(POST_SAVED_EVENT, { detail }));
}

export function usePostSaved(handler: (detail: PostSavedDetail) => void) {
    const handlerRef = useRef(handler);

    useEffect(() => {
        handlerRef.current = handler;
    });

    useEffect(() => {
        const listener = (event: Event) =>
            handlerRef.current((event as CustomEvent<PostSavedDetail>).detail);

        window.addEventListener(POST_SAVED_EVENT, listener);
        return () => window.removeEventListener(POST_SAVED_EVENT, listener);
    }, []);
}
