'use client';

import './TabsPage.scss';

import { useState } from 'react';

import { useSearchParams } from '@/navigation';

import Tabs from '../Ui/Tabs';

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

    const requested = picked ?? urlTab;
    const found = pages.findIndex(
        (page: any) =>
            page.key === requested || (page.aliases || []).includes(requested),
    );
    const active = pages[found === -1 ? 0 : found];

    if (!active) {
        return null;
    }

    // A page's `content` is its body, while a Tabs item's `content` is the
    // tab's label: pass the tabs only what belongs in the tab button, or
    // every page renders inside its own button.
    const tabs = pages.map(({ content, aliases, ...tab }: any) => tab);

    return (
        <div className={`tabs_page ${className}`.trim()}>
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
                {aside ? <div className="tabs_page_aside">{aside}</div> : null}
            </div>

            <div key={active.key} className="tabs_page_content" role="tabpanel">
                {active.content}
            </div>
        </div>
    );
};

export default TabsPage;
