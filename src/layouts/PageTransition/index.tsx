'use client';

import { useState } from 'react';

import { useLocation } from '@/navigation';
import { isReturningScrolled } from '../../utils/feedMemory';

import './PageTransition.scss';

const sectionOf = (pathname: string | null) =>
    (pathname || '/').split('/').filter(Boolean)[0] || '';

function Page({
    locationKey,
    children,
}: {
    locationKey: string;
    children: React.ReactNode;
}) {
    // A feed put back where it was left appears at once: fading it in would
    // fade the glass of its header with posts already under it.
    const [instant] = useState(() => isReturningScrolled(locationKey));

    return (
        <div
            className={`page_transition${
                instant ? ' page_transition_instant' : ''
            }`}
        >
            {children}
        </div>
    );
}

export default function PageTransition({
    children,
}: {
    children: React.ReactNode;
}) {
    const { pathname, key } = useLocation();

    return (
        <Page key={sectionOf(pathname)} locationKey={key}>
            {children}
        </Page>
    );
}
