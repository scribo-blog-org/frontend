import { describe, expect, it } from 'vitest';

import { applyFilters, filterValues, numberOptions } from './logFilters';
import { RUNTIME_SERVICES } from './logsToolbar';

const base = {
    view: 'events',
    levelFilter: 'all',
    typeFilter: 'all',
    entity: { type: null, id: null } as any,
    services: RUNTIME_SERVICES,
    statusFilter: '',
    minMs: '',
    maxMs: '',
};

// Applies the values to a plain object, as the toolbar state would.
const apply = (state: any, values: string[], picked?: any) => {
    const next = { ...state };
    const set = (key: string) => (value: any) => {
        next[key] = value;
    };

    applyFilters(
        {
            view: state.view,
            entity: state.entity,
            setLevelFilter: set('levelFilter'),
            setTypeFilter: set('typeFilter'),
            setEntity: set('entity'),
            setServices: set('services'),
            setStatusFilter: set('statusFilter'),
            setMinMs: set('minMs'),
            setMaxMs: set('maxMs'),
        },
        values,
        picked,
    );

    return next;
};

describe('log filters as chips', () => {
    it('has no chips without filters', () => {
        expect(filterValues(base)).toEqual([]);
        expect(filterValues({ ...base, view: 'runtime' })).toEqual([]);
    });

    it('goes to the filters and back', () => {
        const events = ['level:error', 'type:login', 'user:42'];
        const runtime = ['level:warn', 'service:socket', 'status:500', 'min:9'];

        expect(filterValues(apply(base, events))).toEqual(events);
        expect(
            filterValues(apply({ ...base, view: 'runtime' }, runtime)),
        ).toEqual(runtime);
    });

    it('keeps the filters of the other log', () => {
        const state = { ...base, statusFilter: '404', services: ['socket'] };
        const next = apply(state, ['type:login']);

        expect(next.statusFilter).toBe('404');
        expect(next.services).toEqual(['socket']);
    });

    it('takes the last entity and its name', () => {
        const next = apply(base, ['user:1', 'post:2'], {
            value: 'post:2',
            label: 'Hello',
        });

        expect(next.entity).toEqual({ type: 'post', id: '2', name: 'Hello' });
    });

    it('goes back to every service when the last chip is removed', () => {
        const next = apply(
            { ...base, view: 'runtime', services: ['socket'] },
            [],
        );

        expect(next.services).toEqual(RUNTIME_SERVICES);
    });
});

describe('numberOptions', () => {
    it('offers a status only for a real code', () => {
        expect(numberOptions('500').map((item) => item.value)).toEqual([
            'status:500',
            'min:500',
            'max:500',
        ]);
        expect(numberOptions('1500').map((item) => item.value)).toEqual([
            'min:1500',
            'max:1500',
        ]);
        expect(numberOptions('5a')).toEqual([]);
    });
});
