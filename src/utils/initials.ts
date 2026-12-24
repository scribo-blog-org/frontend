/**
 * One or two letters for an avatar without a picture: the first letters of the
 * first two words ("dev-admin" → "DA"), or the first letter of a single one.
 */
export function initials(name: unknown): string {
    if (typeof name !== 'string') {
        return '';
    }

    return name
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => Array.from(word)[0].toUpperCase())
        .join('');
}
