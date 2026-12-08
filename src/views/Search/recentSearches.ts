const STORAGE_KEY = 'scribo:recent-searches';
const LIMIT = 8;

const normalize = (query: string) => query.trim().replace(/\s+/g, ' ');

export const readRecentSearches = (): string[] => {
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];

        return Array.isArray(parsed)
            ? parsed
                  .filter((item) => typeof item === 'string' && item.trim())
                  .slice(0, LIMIT)
            : [];
    } catch {
        return [];
    }
};

const write = (items: string[]) => {
    try {
        if (items.length) {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
        } else {
            window.localStorage.removeItem(STORAGE_KEY);
        }
    } catch {
        // Storage can be unavailable (private mode, quota); recents are optional.
    }

    return items;
};

/** Adds a query to the front of the list, deduped case-insensitively. */
export const pushRecentSearch = (query: string): string[] => {
    const value = normalize(query);
    const current = readRecentSearches();

    if (value.length < 2) {
        return current;
    }

    const key = value.toLowerCase();

    return write(
        [
            value,
            ...current.filter((item) => item.toLowerCase() !== key),
        ].slice(0, LIMIT),
    );
};

export const removeRecentSearch = (query: string): string[] => {
    const key = query.toLowerCase();

    return write(
        readRecentSearches().filter((item) => item.toLowerCase() !== key),
    );
};

export const clearRecentSearches = (): string[] => write([]);
