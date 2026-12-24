export type PageSlot = number | 'gap-start' | 'gap-end';

const SLOTS = 7;

const range = (from: number, length: number) =>
    Array.from({ length }, (_, index) => from + index);

/**
 * Zero-based pages to show. Past seven pages there are always seven slots, so
 * the buttons stay under the cursor while paging: first and last page, the
 * current one with its neighbours, and gaps for the rest.
 */
export function pageSlots(current: number, count: number): PageSlot[] {
    if (count <= SLOTS) {
        return range(0, Math.max(count, 0));
    }

    const last = count - 1;

    if (current <= 3) {
        return [...range(0, 5), 'gap-end', last];
    }

    if (current >= last - 3) {
        return [0, 'gap-start', ...range(last - 4, 5)];
    }

    return [0, 'gap-start', ...range(current - 1, 3), 'gap-end', last];
}
