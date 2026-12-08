'use client';

import { createContext } from 'react';

export type FeedHeaderContextValue = {
    /**
     * Element inside the mobile feed top bar where the feed tabs are portaled.
     * `null` on desktop (or outside the feed), so the tabs render in place.
     */
    tabsSlot: HTMLElement | null;
};

export const FeedHeaderContext = createContext<FeedHeaderContextValue>({
    tabsSlot: null,
});
