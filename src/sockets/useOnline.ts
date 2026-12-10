'use client';

import { useCallback, useSyncExternalStore } from 'react';

import { loadOnlineStatusForUsers, subscribePresenceChanges } from './presence';
import { socketClient } from './socket.client';

// The server answers for at most this many users per query.
const QUERY_LIMIT = 100;
const BATCH_MS = 30;

const online = new Map<string, boolean>();
const watchers = new Map<string, Set<() => void>>();
const queue = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;
let started = false;

const setOnline = (id: string, value: boolean) => {
    if (Boolean(online.get(id)) === value) {
        return;
    }
    online.set(id, value);
    watchers.get(id)?.forEach((notify) => notify());
};

const flush = () => {
    timer = null;

    // Signed out or still connecting: everything is asked again on sign-in.
    if (!socketClient.isReady()) {
        queue.clear();
        return;
    }

    const ids = [...queue].filter((id) => watchers.has(id));
    queue.clear();

    for (let start = 0; start < ids.length; start += QUERY_LIMIT) {
        const part = ids.slice(start, start + QUERY_LIMIT);
        loadOnlineStatusForUsers(part).then((status: any) => {
            part.forEach((id) => setOnline(id, Boolean(status?.[id])));
        });
    }
};

const ask = (ids: Iterable<string>) => {
    for (const id of ids) {
        queue.add(id);
    }
    timer ??= setTimeout(flush, BATCH_MS);
};

const start = () => {
    if (started) {
        return;
    }
    started = true;

    subscribePresenceChanges((id: string, value: boolean) => {
        if (watchers.has(id)) {
            setOnline(id, value);
        }
    });

    socketClient.onReadyChange((ready: boolean) => {
        if (ready) {
            ask(watchers.keys());
            return;
        }
        [...online.keys()].forEach((id) => setOnline(id, false));
    });
};

const watch = (id: string, notify: () => void) => {
    start();

    const current = watchers.get(id);
    if (current) {
        current.add(notify);
    } else {
        watchers.set(id, new Set([notify]));
        ask([id]);
    }

    return () => {
        const set = watchers.get(id);
        set?.delete(notify);
        if (set && !set.size) {
            watchers.delete(id);
            online.delete(id);
        }
    };
};

/**
 * Live online state of a user. Every badge on the page shares one subscription
 * and batched queries. Users who hide their activity are never online here, and
 * neither are payloads that do not say whether the activity is public.
 */
export function useOnline(user: any): boolean {
    const id =
        user?._id && user.is_last_activity_public === true
            ? String(user._id)
            : '';

    const subscribe = useCallback(
        (notify: () => void) => (id ? watch(id, notify) : () => {}),
        [id],
    );

    return useSyncExternalStore(
        subscribe,
        () => Boolean(id && online.get(id)),
        () => false,
    );
}
