import { useEffect, useState } from 'react';

import { getDiscover } from '../api/search.api';

/**
 * Popular tags and people to follow, shared by the feed side panel, the
 * search page and the command palette. One request per two minutes.
 */
const TTL_MS = 120_000;

type Discover = { tags: any[]; people: any[] };

let shared: { at: number; data: Discover; viewer: string } | null = null;
// Keyed by viewer: a guest's answer may contain the account that has just
// signed in.
let inFlight: { viewer: string; request: Promise<Discover> } | null = null;

export const loadDiscover = (viewer: string) => {
    if (shared && shared.viewer === viewer && Date.now() - shared.at < TTL_MS) {
        return Promise.resolve(shared.data);
    }

    if (inFlight?.viewer === viewer) {
        return inFlight.request;
    }

    const current = {
        viewer,
        request: getDiscover()
            .then((result: Discover) => {
                const data = {
                    ...result,
                    people: result.people.filter(
                        (user) => !viewer || String(user._id) !== viewer,
                    ),
                };

                if (inFlight === current) {
                    shared = { at: Date.now(), data, viewer };
                }

                return data;
            })
            .finally(() => {
                if (inFlight === current) {
                    inFlight = null;
                }
            }),
    };

    inFlight = current;

    return current.request;
};

export function useDiscover(viewerId?: string | null) {
    const viewer = viewerId ? String(viewerId) : '';
    const [data, setData] = useState<Discover | null>(
        shared && shared.viewer === viewer ? shared.data : null,
    );

    useEffect(() => {
        let cancelled = false;

        loadDiscover(viewer).then((next) => {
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
