import { describe, expect, it } from 'vitest';

import { requestSteps } from './requestSteps';

describe('requestSteps', () => {
    it('puts replies and status changes in one order', () => {
        const steps = requestSteps({
            replies: [
                { text: 'first', created_date: '2026-01-01T10:00:00Z' },
                { text: 'last', created_date: '2026-01-03T10:00:00Z' },
            ],
            status_changes: [
                { to: 'in_review', created_date: '2026-01-02T10:00:00Z' },
            ],
        });

        expect(steps.map((step) => step.entry.text ?? step.entry.to)).toEqual([
            'first',
            'in_review',
            'last',
        ]);
    });

    it('is empty for a new request without a history', () => {
        expect(requestSteps({})).toEqual([]);
    });
});
