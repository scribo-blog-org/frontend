import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getUsersByIds } from './users.api';

const apiFetch = vi.hoisted(() => vi.fn());

vi.mock('./http', () => ({ apiFetch }));

beforeEach(() => {
    apiFetch.mockReset();
});

describe('getUsersByIds', () => {
    it('sends every id as its own parameter, without repeats', async () => {
        const data = [{ _id: 'a' }, { _id: 'b' }];
        apiFetch.mockResolvedValueOnce({
            json: async () => ({ status: true, data }),
        });

        expect(await getUsersByIds(['a', 'b', 'a', ''])).toEqual(data);

        const url = new URL(apiFetch.mock.calls[0][0], 'http://localhost');
        expect(url.searchParams.getAll('_id')).toEqual(['a', 'b']);
    });

    it('does not ask the server without ids', async () => {
        expect(await getUsersByIds([])).toEqual([]);
        expect(apiFetch).not.toHaveBeenCalled();
    });
});
