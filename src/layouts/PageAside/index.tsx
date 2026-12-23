'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

import SiteLinks from '../../components/SiteLinks';

import './PageAside.scss';

type AsideContextValue = {
    slot: HTMLElement | null;
    setCount: (update: (count: number) => number) => void;
};

const AsideContext = createContext<AsideContextValue | null>(null);

/**
 * Two-column frame for default pages: the page column plus an optional
 * auxiliary column on the right (wide screens only). A page fills the right
 * column by rendering `<PageAside>`; without it the frame is a plain column.
 * The site links (API, Design system, socials) stay at the bottom of the
 * column: the app has no footer.
 */
export function PageAsideFrame({ children }: { children: React.ReactNode }) {
    const [slot, setSlot] = useState<HTMLElement | null>(null);
    const [count, setCount] = useState(0);
    const value = useMemo(() => ({ slot, setCount }), [slot]);

    return (
        <AsideContext.Provider value={value}>
            <div
                className={`page-aside-frame${
                    count > 0 ? ' page-aside-frame_with-aside' : ''
                }`}
            >
                <div className="page-aside-frame_main">{children}</div>
                <aside
                    className="page-aside-frame_aside"
                    aria-label="Suggestions"
                    hidden={count === 0}
                >
                    <div ref={setSlot} className="page-aside-frame_slot" />
                    {count > 0 ? (
                        <SiteLinks className="page-aside-frame_links" />
                    ) : null}
                </aside>
            </div>
        </AsideContext.Provider>
    );
}

/** Content for the right auxiliary column of the current page. */
export function PageAside({ children }: { children: React.ReactNode }) {
    const context = useContext(AsideContext);
    const setCount = context?.setCount;

    useEffect(() => {
        if (!setCount) {
            return;
        }

        setCount((count) => count + 1);

        return () => setCount((count) => count - 1);
    }, [setCount]);

    if (!context?.slot) {
        return null;
    }

    return createPortal(
        <div className="page-aside">{children}</div>,
        context.slot,
    );
}
