import type { LogsToolbar } from './logsToolbar';
import { RUNTIME_SERVICES, levelFromValues, levelValues } from './logsToolbar';

type Filters = Pick<
    LogsToolbar,
    | 'view'
    | 'levelFilter'
    | 'typeFilter'
    | 'entity'
    | 'services'
    | 'statusFilter'
    | 'minMs'
    | 'maxMs'
>;

type Setters = Pick<
    LogsToolbar,
    | 'view'
    | 'entity'
    | 'setLevelFilter'
    | 'setTypeFilter'
    | 'setEntity'
    | 'setServices'
    | 'setStatusFilter'
    | 'setMinMs'
    | 'setMaxMs'
>;

type Option = { value: string; label: string; hint?: string };

const FIXED_KINDS = ['level', 'type', 'service', 'status', 'min', 'max'];

/** What a typed number can mean in the runtime log. */
export const numberOptions = (text: string): Option[] => {
    if (!/^\d{1,7}$/.test(text)) {
        return [];
    }

    return [
        ...(/^[1-5]\d\d$/.test(text)
            ? [
                  {
                      value: `status:${text}`,
                      label: `Status ${text}`,
                      hint: 'Status code',
                  },
              ]
            : []),
        {
            value: `min:${text}`,
            label: `At least ${text} ms`,
            hint: 'Duration',
        },
        { value: `max:${text}`, label: `At most ${text} ms`, hint: 'Duration' },
    ];
};

/** Filters of the open log as `kind:value` ids, one per chip. */
export const filterValues = (filters: Filters): string[] => {
    const levels = levelValues(filters.levelFilter).map(
        (level) => `level:${level}`,
    );

    if (filters.view === 'events') {
        const { type, id } = filters.entity;

        return [
            ...levels,
            ...levelValues(filters.typeFilter).map((name) => `type:${name}`),
            ...(type && id ? [`${type}:${id}`] : []),
        ];
    }

    return [
        ...levels,
        // Every service is the same as no filter.
        ...(filters.services.length === RUNTIME_SERVICES.length
            ? []
            : filters.services.map((service) => `service:${service}`)),
        ...(filters.statusFilter ? [`status:${filters.statusFilter}`] : []),
        ...(filters.minMs ? [`min:${filters.minMs}`] : []),
        ...(filters.maxMs ? [`max:${filters.maxMs}`] : []),
    ];
};

/**
 * Puts the chips back into the filters. Only the filters of the open log
 * change; where one value is allowed, the last picked one wins. `picked` is
 * the option just chosen, for its name.
 */
export const applyFilters = (
    toolbar: Setters,
    values: string[],
    picked?: Option,
) => {
    const of = (kind: string) =>
        values
            .filter((value) => value.startsWith(`${kind}:`))
            .map((value) => value.slice(kind.length + 1));
    const last = (kind: string) => of(kind).at(-1) ?? '';

    toolbar.setLevelFilter(levelFromValues(of('level')));

    if (toolbar.view === 'events') {
        toolbar.setTypeFilter(levelFromValues(of('type')));

        const entity = values
            .filter(
                (value) =>
                    !FIXED_KINDS.includes(value.slice(0, value.indexOf(':'))),
            )
            .at(-1);

        if (!entity) {
            toolbar.setEntity({ type: null, id: null });
            return;
        }

        const index = entity.indexOf(':');
        const type = entity.slice(0, index);
        const id = entity.slice(index + 1);

        if (toolbar.entity.type !== type || toolbar.entity.id !== id) {
            toolbar.setEntity({
                type,
                id,
                name: picked?.value === entity ? picked.label : undefined,
            });
        }

        return;
    }

    const services = RUNTIME_SERVICES.filter((service) =>
        of('service').includes(service),
    );

    toolbar.setServices(services.length ? services : RUNTIME_SERVICES);
    toolbar.setStatusFilter(last('status'));
    toolbar.setMinMs(last('min'));
    toolbar.setMaxMs(last('max'));
};
