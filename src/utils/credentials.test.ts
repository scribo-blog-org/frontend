import { describe, expect, it } from 'vitest';

import {
    PASSWORD_MISMATCH,
    isEmail,
    passwordRules,
    repeatPasswordState,
} from './credentials';

describe('isEmail', () => {
    it('accepts a full address and ignores spaces around it', () => {
        expect(isEmail('you@example.com')).toBe(true);
        expect(isEmail(' you@example.com ')).toBe(true);
    });

    it('rejects an unfinished address', () => {
        expect(isEmail('')).toBe(false);
        expect(isEmail('you@example')).toBe(false);
        expect(isEmail('you @example.com')).toBe(false);
    });
});

describe('passwordRules', () => {
    const met = (value: string, current?: string) =>
        passwordRules(value, current).map((rule) => rule.met);

    it('checks the length', () => {
        expect(met('1234567')).toEqual([false]);
        expect(met('12345678')).toEqual([true]);
        expect(met('1'.repeat(65))).toEqual([false]);
    });

    it('compares with the current password once both are typed', () => {
        expect(met('12345678', '')).toEqual([true, false]);
        expect(met('12345678', '12345678')).toEqual([true, false]);
        expect(met('12345678', '87654321')).toEqual([true, true]);
    });
});

describe('repeatPasswordState', () => {
    it('confirms only a long enough match', () => {
        expect(repeatPasswordState('', '').success).toBeNull();
        expect(repeatPasswordState('123', '123').success).toBeNull();
        expect(repeatPasswordState('12345678', '1234567').success).toBeNull();
        expect(repeatPasswordState('12345678', '12345678').success).toBe(
            'Passwords match',
        );
    });

    it('drops a stale mismatch but keeps other errors', () => {
        expect(
            repeatPasswordState('12345678', '12345678', PASSWORD_MISMATCH)
                .error,
        ).toBeNull();
        expect(
            repeatPasswordState('12345678', '12345678', 'Try later'),
        ).toEqual({ error: 'Try later', success: null });
    });
});
