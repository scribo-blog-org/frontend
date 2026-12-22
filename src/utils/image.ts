import { apiUrl } from '../config';
import { usesLocalDevApi } from '../config/publicEnv';

export function mediaUrl(value: unknown) {
    if (typeof value !== 'string' || !value) {
        return '';
    }

    if (value.startsWith('/uploads/')) {
        if (usesLocalDevApi()) {
            return value;
        }

        return `${apiUrl().replace(/\/+$/, '')}${value}`;
    }

    return value;
}
