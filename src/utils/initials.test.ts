import { describe, expect, it } from 'vitest';

import { initials } from './initials';

describe('initials', () => {
    it('takes the first letters of the first two words', () => {
        expect(initials('dev-admin')).toBe('DA');
        expect(initials('Book club of Kyiv')).toBe('BC');
        expect(initials('some_nick.name')).toBe('SN');
    });

    it('takes one letter of a single word', () => {
        expect(initials('service')).toBe('S');
        expect(initials('макс')).toBe('М');
    });

    it('skips symbols and emoji around the words', () => {
        expect(initials('🔥 hot takes')).toBe('HT');
        expect(initials('__ghost__')).toBe('G');
    });

    it('is empty when there is nothing to show', () => {
        expect(initials(undefined)).toBe('');
        expect(initials('')).toBe('');
        expect(initials('—')).toBe('');
    });
});
