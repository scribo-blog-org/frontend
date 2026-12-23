import { describe, expect, it } from 'vitest';

import { excerpt, splitMatches } from './highlight';

const marked = (text: string, query: string) =>
    splitMatches(text, query)
        .map((part) => (part.match ? `[${part.text}]` : part.text))
        .join('');

describe('splitMatches', () => {
    it('marks every match and keeps the case of the text', () => {
        expect(marked('Error: no error', 'ERROR')).toBe('[Error]: no [error]');
    });

    it('takes special characters literally', () => {
        expect(marked('GET /a.b(c) /aXb', '/a.b(')).toBe('GET [/a.b(]c) /aXb');
    });

    it('lets a space match an underscore, like the server', () => {
        expect(marked('slow_request', 'slow request')).toBe('[slow_request]');
    });

    it('leaves the text whole without a search', () => {
        expect(splitMatches('text', '  ')).toEqual([
            { text: 'text', match: false },
        ]);
    });
});

describe('excerpt', () => {
    it('cuts a long text around the match', () => {
        expect(excerpt('aaaaaaaa needle bbbbbbbb', 'needle', 3, 4)).toBe(
            '…aa needle bbb…',
        );
    });

    it('does not cut a short text', () => {
        expect(excerpt('a needle b', 'needle')).toBe('a needle b');
    });

    it('is null when nothing matches', () => {
        expect(excerpt('text', 'other')).toBeNull();
        expect(excerpt('text', '')).toBeNull();
    });
});
