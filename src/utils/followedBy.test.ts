import { describe, expect, it } from 'vitest';

import { followedByParts, mutualIds } from './followedBy';

describe('mutualIds', () => {
    it('keeps the order of the first list', () => {
        expect(mutualIds(['a', 'b', 'c'], ['c', 'x', 'a'])).toEqual(['a', 'c']);
    });

    it('is empty when a list is missing', () => {
        expect(mutualIds(undefined, ['a'])).toEqual([]);
        expect(mutualIds(['a'], null)).toEqual([]);
    });
});

describe('followedByParts', () => {
    it('names up to two people and counts the rest', () => {
        expect(followedByParts(['a'], 1)).toEqual({ named: ['a'], rest: 0 });
        expect(followedByParts(['a', 'b'], 2)).toEqual({
            named: ['a', 'b'],
            rest: 0,
        });
        expect(followedByParts(['a', 'b', 'c'], 3)).toEqual({
            named: ['a', 'b'],
            rest: 1,
        });
        expect(followedByParts(['a', 'b', 'c'], 7)).toEqual({
            named: ['a', 'b'],
            rest: 5,
        });
        expect(followedByParts([], 0)).toEqual({ named: [], rest: 0 });
    });

    it('counts people that could not be loaded', () => {
        expect(followedByParts(['a'], 3)).toEqual({ named: ['a'], rest: 2 });
    });
});
