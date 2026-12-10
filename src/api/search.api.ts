import { apiUrl } from '../config';
import { apiFetch } from './http';

const searchSite = async (q: any) => {
    const query = String(q || '').trim();
    if (query.length < 2) {
        return {
            status: true,
            data: { posts: [], users: [] },
        };
    }

    try {
        const response = await apiFetch(
            `${apiUrl()}/api/search?q=${encodeURIComponent(query)}`,
        );
        return await response.json();
    } catch (err: any) {
        return {
            status: false,
            message: err?.message || 'Search failed',
            data: null,
        };
    }
};

const searchHashtags = async (q: any) => {
    const query = String(q || '').trim();
    if (query.length < 2) {
        return [];
    }

    try {
        const response = await apiFetch(
            `${apiUrl()}/api/search/hashtags?q=${encodeURIComponent(query)}`,
        );
        const result = await response.json();
        return Array.isArray(result?.data) ? result.data : [];
    } catch {
        return [];
    }
};

const searchUsers = async (q: any) => {
    const query = String(q || '')
        .trim()
        .replace(/^@/, '');
    if (query.length < 1) {
        return [];
    }

    try {
        const result = await searchSite(query);
        return Array.isArray(result?.data?.users) ? result.data.users : [];
    } catch {
        return [];
    }
};

const readJson = async (request: Promise<any>) => {
    try {
        const response = await request;
        return await response.json();
    } catch (err: any) {
        return { status: false, message: err?.message, data: null };
    }
};

/** Popular hashtags and people to follow: `{ tags, people }`. */
const getDiscover = async () => {
    const result = await readJson(apiFetch(`${apiUrl()}/api/search/discover`));

    return result?.status
        ? {
              tags: Array.isArray(result.data?.tags) ? result.data.tags : [],
              people: Array.isArray(result.data?.people)
                  ? result.data.people
                  : [],
          }
        : { tags: [], people: [] };
};

const recentList = (result: any) =>
    result?.status && Array.isArray(result.data) ? result.data : null;

/** Recent searches of the signed-in user, newest first. */
const getRecentSearches = async () =>
    recentList(await readJson(apiFetch(`${apiUrl()}/api/search/recent`)));

const rememberSearch = async (q: string) =>
    recentList(
        await readJson(
            apiFetch(`${apiUrl()}/api/search/recent`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ q }),
            }),
        ),
    );

/** Forgets one query, or the whole history when `q` is omitted. */
const forgetSearch = async (q?: string) =>
    recentList(
        await readJson(
            apiFetch(
                `${apiUrl()}/api/search/recent${
                    q ? `?q=${encodeURIComponent(q)}` : ''
                }`,
                { method: 'DELETE' },
            ),
        ),
    );

export {
    searchSite,
    searchHashtags,
    searchUsers,
    getDiscover,
    getRecentSearches,
    rememberSearch,
    forgetSearch,
};
