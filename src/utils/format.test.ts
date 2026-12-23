import { describe, expect, it } from 'vitest';

import { format_month_year } from './format';

describe('format_month_year', () => {
    it('takes the month in UTC', () => {
        expect(format_month_year('2025-03-31T23:30:00.000Z')).toBe(
            'March 2025',
        );
    });

    it('is empty without a valid date', () => {
        expect(format_month_year(undefined)).toBe('');
        expect(format_month_year('nonsense')).toBe('');
    });
});
