import { describe, expect, it } from 'vitest';

import { findEventMatch, findRuntimeMatch } from './logMatch';

describe('findEventMatch', () => {
    const log = {
        _id: 'abc',
        type: 'login_failed',
        data: {
            reason: 'bad_password',
            request: { id: 'req-77', ip: '10.0.0.5', path: '/api/login' },
        },
    };

    it('names the field as the details do', () => {
        expect(findEventMatch(log, {}, '10.0.0')).toEqual({
            label: 'IP',
            text: '10.0.0.5',
        });
        expect(findEventMatch(log, {}, 'api/log')).toEqual({
            label: 'Path',
            text: '/api/login',
        });
    });

    it('falls back to the stored value', () => {
        expect(findEventMatch(log, {}, 'bad password')).toEqual({
            label: 'Reason',
            text: 'bad_password',
        });
    });

    it('is null when nothing matches', () => {
        expect(findEventMatch(log, {}, 'nothing')).toBeNull();
    });
});

describe('findRuntimeMatch', () => {
    it('looks inside nested data', () => {
        const entry = {
            msg: 'Failed',
            data: { error: { stack: 'at run (main.ts:1)' } },
        };

        expect(findRuntimeMatch(entry, 'main.ts')).toEqual({
            label: 'Stack',
            text: 'at run (main.ts:1)',
        });
    });
});
