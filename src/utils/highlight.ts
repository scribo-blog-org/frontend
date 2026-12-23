/**
 * The text a search looked for, as the server matches it: case does not
 * matter, and a space also matches an underscore. Null for an empty search.
 */
export const matcher = (query: string): RegExp | null => {
    const text = query.trim();

    if (!text) {
        return null;
    }

    const pattern = text
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        .replace(/\s+/g, '[\\s_]+');

    return new RegExp(pattern, 'gi');
};

export type TextPart = { text: string; match: boolean };

/** Splits a text into plain and matched parts, in order. */
export const splitMatches = (text: string, query: string): TextPart[] => {
    const regex = matcher(query);

    if (!regex) {
        return [{ text, match: false }];
    }

    const parts: TextPart[] = [];
    let last = 0;

    for (const found of text.matchAll(regex)) {
        if (found.index > last) {
            parts.push({ text: text.slice(last, found.index), match: false });
        }

        parts.push({ text: found[0], match: true });
        last = found.index + found[0].length;
    }

    if (last < text.length) {
        parts.push({ text: text.slice(last), match: false });
    }

    return parts;
};

/**
 * A text for a one-line place: whole when it is short or has no match, else from
 * the word where the match begins, or earlier when little text follows it.
 */
export const fromMatch = (text: string, query: string, whole = 48): string => {
    const found = matcher(query)?.exec(text);

    if (!found || text.length <= whole) {
        return text;
    }

    const from = Math.min(found.index, text.length - whole);
    const word = text.slice(0, from).search(/\S*$/);
    const start = from - word <= 24 ? word : from;

    return start > 0 ? `…${text.slice(start)}` : text;
};

/**
 * The piece of a long text around its first match, with "…" where it is cut.
 * Null when nothing matches.
 */
export const excerpt = (
    text: string,
    query: string,
    before = 24,
    after = 120,
): string | null => {
    const found = matcher(query)?.exec(text);

    if (!found) {
        return null;
    }

    const start = Math.max(0, found.index - before);
    const end = Math.min(text.length, found.index + found[0].length + after);

    return `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`;
};
