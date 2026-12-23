import { excerpt } from '../../utils/highlight';
import { describeDetails, type KnownNames } from './logFormat';

export type FieldMatch = { label: string; text: string };

type Field = { label: string; value: string };

const labelOf = (key: string) => {
    const text = key.replace(/_/g, ' ');

    return text.charAt(0).toUpperCase() + text.slice(1);
};

// Every stored value of a record under the name of its own key.
const fieldsOf = (value: unknown, key = ''): Field[] => {
    if (value === null || value === undefined || value === '') {
        return [];
    }

    if (Array.isArray(value)) {
        return value.flatMap((item) => fieldsOf(item, key));
    }

    if (typeof value === 'object') {
        return Object.entries(value).flatMap(([name, item]) =>
            fieldsOf(item, name),
        );
    }

    return [{ label: labelOf(key), value: String(value) }];
};

const firstMatch = (fields: Field[], query: string): FieldMatch | null => {
    for (const field of fields) {
        const text = excerpt(field.value, query);

        if (text !== null) {
            return { label: field.label, text };
        }
    }

    return null;
};

/** The field of an event the search matched, named as in its details. */
export const findEventMatch = (
    log: any,
    names: KnownNames,
    query: string,
): FieldMatch | null => {
    const details = describeDetails(log, undefined, names);

    return firstMatch(
        [
            ...(details.route
                ? [{ label: 'Path', value: details.route.path }]
                : []),
            ...details.request,
            ...details.facts,
            ...details.error,
            ...fieldsOf(log),
        ],
        query,
    );
};

export const findRuntimeMatch = (
    entry: any,
    query: string,
): FieldMatch | null => firstMatch(fieldsOf(entry), query);
