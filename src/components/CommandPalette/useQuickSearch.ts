'use client';

import { useEffect, useRef, useState } from 'react';

import { searchHashtags, searchSite } from '../../api/search.api';

type QuickResults = {
    /** The query these results belong to ('' when there are none). */
    query: string;
    users: any[];
    posts: any[];
    tags: string[];
};

const EMPTY: QuickResults = { query: '', users: [], posts: [], tags: [] };

type Options = {
    site?: boolean;
    hashtags?: boolean;
    delay?: number;
};

/**
 * Debounced search-as-you-type. Previous results stay in place while the next
 * request is in flight (so lists do not collapse and jump), and responses for
 * an outdated query are dropped.
 */
export function useQuickSearch(
    raw: string,
    { site = true, hashtags = false, delay = 200 }: Options = {},
) {
    const query = raw.trim();
    const [results, setResults] = useState<QuickResults>(EMPTY);
    const [loading, setLoading] = useState(false);
    const requestId = useRef(0);

    useEffect(() => {
        const id = ++requestId.current;

        if (query.length < 2) {
            setResults(EMPTY);
            setLoading(false);
            return;
        }

        setLoading(true);

        const handle = window.setTimeout(async () => {
            const [siteResponse, tags] = await Promise.all([
                site ? searchSite(query) : null,
                hashtags ? searchHashtags(query) : [],
            ]);

            if (id !== requestId.current) {
                return;
            }

            setResults({
                query,
                users: siteResponse?.data?.users || [],
                posts: siteResponse?.data?.posts || [],
                tags: Array.isArray(tags) ? tags : [],
            });
            setLoading(false);
        }, delay);

        return () => window.clearTimeout(handle);
    }, [query, site, hashtags, delay]);

    return { ...results, loading };
}
