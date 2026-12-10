import { useEffect, useState } from 'react';

import { getDiscover } from '../api/search.api';

/**
 * Popular tags and people to follow, shared by the feed side panel, the
 * search page and the command palette. One request per two minutes.
 */
const TTL_MS = 120_000;

type Discover = { tags: any[]; people: any[] };

let shared: { at: number; data: Discover; viewer: string } | null = null;
let inFlight: Promise<Discover> | null = null;

const load = (viewer: string) => {
    if (shared && shared.viewer === viewer && Date.now() - shared.at < TTL_MS) {
        return Promise.resolve(shared.data);
    }

    if (!inFlight) {
        inFlight = getDiscover()
            .then((data: Discover) => {
                shared = { at: Date.now(), data, viewer };
                return data;
            })
            .finally(() => {
                inFlight = null;
            });
    }

    return inFlight;
};

export function useDiscover(viewerId?: string | null) {
    const viewer = viewerId ? String(viewerId) : '';
    const [data, setData] = useState<Discover | null>(
        shared && shared.viewer === viewer ? shared.data : null,
    );

    useEffect(() => {
        let cancelled = false;

        load(viewer).then((next) => {
            if (!cancelled) {
                setData(next);
            }
        });

        return () => {
            cancelled = true;
        };
    }, [viewer]);

    return { data, loading: data === null };
}
