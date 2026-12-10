import { apiUrl } from '../config';
import { apiFetch } from '../api/http';

/**
 * Small in-memory cache of public user profiles for hover cards and side
 * panels: repeated hovers over the same author do not refetch, and parallel
 * hovers share one request.
 */
const TTL_MS = 60_000;

type Entry = { at: number; data: any };

const cache = new Map<string, Entry>();
const inFlight = new Map<string, Promise<any>>();

const keyOf = (nickName: string) => String(nickName || '').toLowerCase();

export function peekUserSummary(nickName: string) {
    const entry = cache.get(keyOf(nickName));

    return entry && Date.now() - entry.at < TTL_MS ? entry.data : null;
}

export function forgetUserSummary(nickName: string) {
    cache.delete(keyOf(nickName));
}

export async function loadUserSummary(nickName: string) {
    const key = keyOf(nickName);

    if (!key) {
        return null;
    }

    const cached = peekUserSummary(key);

    if (cached) {
        return cached;
    }

    const pending = inFlight.get(key);

    if (pending) {
        return pending;
    }

    const request = apiFetch(
        `${apiUrl()}/api/users/${encodeURIComponent(nickName)}`,
    )
        .then((response: any) => response.json())
        .then((result: any) => {
            const data = result?.status ? result.data : null;

            if (data) {
                cache.set(key, { at: Date.now(), data });
            }

            return data;
        })
        .catch(() => null)
        .finally(() => inFlight.delete(key));

    inFlight.set(key, request);

    return request;
}
