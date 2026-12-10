'use client';

import {
    useCallback,
    useContext,
    useEffect,
    useSyncExternalStore,
} from 'react';

import { AppContext } from '@/providers/AppProviders';
import {
    forgetSearch,
    getRecentSearches,
    rememberSearch,
} from '../../api/search.api';
import {
    clearRecentSearches,
    pushRecentSearch,
    readRecentSearches,
    removeRecentSearch,
} from '../../views/Search/recentSearches';

/**
 * Recent searches shared by the search page and the command palette. Signed-in
 * users keep them in the database; guests fall back to localStorage. One
 * module-level list so a query remembered in the palette shows up on the page.
 */
const LIMIT = 10;
const EMPTY: string[] = [];

let items: string[] = EMPTY;
let loadedFor: string | null = null;
const listeners = new Set<() => void>();

const setItems = (next: string[]) => {
    items = next;
    listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

const normalize = (query: string) => query.trim().replace(/\s+/g, ' ');

const fromServer = (list: any[] | null) =>
    list
        ? list
              .map((item) => (typeof item === 'string' ? item : item?.query))
              .filter((query): query is string => Boolean(query))
        : null;

const load = (viewer: string) => {
    if (loadedFor === viewer) {
        return;
    }

    loadedFor = viewer;

    if (!viewer) {
        setItems(readRecentSearches());
        return;
    }

    setItems(EMPTY);
    getRecentSearches().then((list: any[] | null) => {
        const next = fromServer(list);

        if (next && loadedFor === viewer) {
            setItems(next);
        }
    });
};

export function useRecentSearches() {
    const { profile, profileLoading } = useContext(AppContext);
    const viewer = profile?._id ? String(profile._id) : '';
    const list = useSyncExternalStore(
        subscribe,
        () => items,
        () => EMPTY,
    );

    useEffect(() => {
        if (!profileLoading) {
            load(viewer);
        }
    }, [viewer, profileLoading]);

    const sync = useCallback(
        (request: Promise<any[] | null>) =>
            request.then((result) => {
                const next = fromServer(result);

                if (next && loadedFor === viewer) {
                    setItems(next);
                }
            }),
        [viewer],
    );

    const remember = useCallback(
        (raw: string) => {
            const query = normalize(raw);

            if (query.length < 2) {
                return;
            }

            const key = query.toLowerCase();
            setItems(
                [
                    query,
                    ...items.filter((item) => item.toLowerCase() !== key),
                ].slice(0, LIMIT),
            );

            if (viewer) {
                sync(rememberSearch(query));
            } else {
                pushRecentSearch(query);
            }
        },
        [viewer, sync],
    );

    const remove = useCallback(
        (query: string) => {
            const key = query.toLowerCase();
            setItems(items.filter((item) => item.toLowerCase() !== key));

            if (viewer) {
                sync(forgetSearch(query));
            } else {
                removeRecentSearch(query);
            }
        },
        [viewer, sync],
    );

    const clear = useCallback(() => {
        setItems(EMPTY);

        if (viewer) {
            sync(forgetSearch());
        } else {
            clearRecentSearches();
        }
    }, [viewer, sync]);

    return { items: list, remember, remove, clear };
}
