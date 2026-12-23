'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export const PageToolbarContext = createContext<HTMLElement | null>(null);

/**
 * The controls that rule the open tab: filters, dates, the main action. They
 * render in the page's one bar, under the tabs, wherever the tab puts them.
 */
export const PageToolbar = ({ children }: { children: ReactNode }) => {
    const slot = useContext(PageToolbarContext);

    return slot ? createPortal(children, slot) : null;
};
