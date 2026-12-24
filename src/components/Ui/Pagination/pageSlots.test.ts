import { describe, expect, it } from 'vitest';

import { pageSlots } from './pageSlots';

describe('pageSlots', () => {
    it('lists every page while they fit', () => {
        expect(pageSlots(0, 0)).toEqual([]);
        expect(pageSlots(1, 3)).toEqual([0, 1, 2]);
        expect(pageSlots(6, 7)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    });

    it('keeps the first and last page around the current one', () => {
        expect(pageSlots(0, 20)).toEqual([0, 1, 2, 3, 4, 'gap-end', 19]);
        expect(pageSlots(10, 20)).toEqual([
            0,
            'gap-start',
            9,
            10,
            11,
            'gap-end',
            19,
        ]);
        expect(pageSlots(19, 20)).toEqual([0, 'gap-start', 15, 16, 17, 18, 19]);
    });

    it('always has seven slots with the current page and its neighbours', () => {
        for (let count = 8; count < 15; count += 1) {
            for (let current = 0; current < count; current += 1) {
                const slots = pageSlots(current, count);
                expect(slots).toHaveLength(7);
                expect(new Set(slots).size).toBe(7);
                for (const page of [current - 1, current, current + 1]) {
                    if (page >= 0 && page < count) {
                        expect(slots).toContain(page);
                    }
                }
            }
        }
    });
});
