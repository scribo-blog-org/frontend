'use client';

import './TabsPage.scss';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { useSearchParams } from '@/navigation';

import { useMediaQuery } from '../../hooks/useMediaQuery';
import StickyBar from '../Ui/StickyBar';
import Tabs from '../Ui/Tabs';
import { PageToolbarContext } from './toolbar';

const MOBILE_QUERY = '(max-width: 768px)';

/**
 * Tabs that each open a page. The tabs and the open page's own controls
 * (PageToolbar) share one glass bar, and the page scrolls under it. A page
 * with `fill` takes the height left under the bar and scrolls inside itself.
 */
const TabsPage = ({
    pages,
    label,
    aside = null,
    className = '',
    variant = 'underline',
}: any) => {
    const [searchParams, setSearchParams] = useSearchParams();

    const urlTab = searchParams.get('tab') ?? pages[0]?.key;

    // The router updates the URL at low priority, so a page that animates
    // every frame would hold the switch back. Show the clicked tab at once;
    // when the URL changes, it takes over again.
    const [picked, setPicked] = useState<string | null>(null);
    const [seenUrlTab, setSeenUrlTab] = useState(urlTab);

    if (urlTab !== seenUrlTab) {
        setSeenUrlTab(urlTab);
        setPicked(null);
    }

    const rootRef = useRef<HTMLDivElement | null>(null);
    const [toolbar, setToolbar] = useState<HTMLElement | null>(null);
    const isMobile = useMediaQuery(MOBILE_QUERY);

    const requested = picked ?? urlTab;
    const found = pages.findIndex(
        (page: any) =>
            page.key === requested || (page.aliases || []).includes(requested),
    );
    const active = pages[found === -1 ? 0 : found];

    const activeKey = active?.key;

    // Table heads stick right under the bar, whose height depends on the tab.
    useEffect(() => {
        const root = rootRef.current;
        const bar = root?.firstElementChild;

        if (!root || !bar) {
            return;
        }

        const observer = new ResizeObserver(() =>
            root.style.setProperty(
                '--page-sticky-top',
                `${bar.getBoundingClientRect().height}px`,
            ),
        );

        observer.observe(bar);

        return () => observer.disconnect();
    }, []);

    // Every tab opens at its top.
    useLayoutEffect(() => {
        rootRef.current
            ?.closest('.app-shell_content')
            ?.scrollTo({ top: 0, behavior: 'instant' });
    }, [activeKey]);

    if (!active) {
        return null;
    }

    // A page's `content` is its body, while a Tabs item's `content` is the
    // tab's label: pass the tabs only what belongs in the tab button, or
    // every page renders inside its own button.
    const tabs = pages.map(({ content, aliases, fill, ...tab }: any) => tab);

    // On phones the controls scroll away and only the tabs stay.
    const toolbarSlot = <div className="tabs_page_toolbar" ref={setToolbar} />;

    return (
        <div
            ref={rootRef}
            className={`tabs_page ${active.fill ? 'tabs_page_fill' : ''} ${className}`.trim()}
        >
            <StickyBar as="header">
                <div className="tabs_page_head">
                    <Tabs
                        variant={variant}
                        label={label}
                        items={tabs}
                        activeKey={active.key}
                        onChange={(key: string) => {
                            setPicked(key);
                            setSearchParams({ tab: key }, { replace: true });
                        }}
                    />
                    {aside ? (
                        <div className="tabs_page_aside">{aside}</div>
                    ) : null}
                </div>
                {isMobile ? null : toolbarSlot}
            </StickyBar>
            {isMobile ? toolbarSlot : null}

            <PageToolbarContext.Provider value={toolbar}>
                <div
                    key={active.key}
                    className="tabs_page_content"
                    role="tabpanel"
                >
                    {active.content}
                </div>
            </PageToolbarContext.Provider>
        </div>
    );
};

export default TabsPage;
