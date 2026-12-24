import { beforeEach, describe, expect, it, vi } from 'vitest';

const getDiscover = vi.fn();

vi.mock('../api/search.api', () => ({ getDiscover }));

beforeEach(() => {
    vi.resetModules();
    getDiscover.mockReset();
});

describe('loadDiscover', () => {
    it("does not give a guest's pending answer to the signed-in user", async () => {
        const { loadDiscover } = await import('./useDiscover');
        let answerGuest: (value: any) => void = () => {};

        getDiscover
            .mockReturnValueOnce(
                new Promise((resolve) => {
                    answerGuest = resolve;
                }),
            )
            .mockResolvedValueOnce({ tags: [], people: [{ _id: 'other' }] });

        const guest = loadDiscover('');
        const mine = loadDiscover('me');
        answerGuest({ tags: [], people: [{ _id: 'me' }, { _id: 'other' }] });

        expect((await guest).people).toHaveLength(2);
        expect((await mine).people).toEqual([{ _id: 'other' }]);
        expect((await loadDiscover('me')).people).toEqual([{ _id: 'other' }]);
        expect(getDiscover).toHaveBeenCalledTimes(2);
    });

    it('drops the viewer from the list', async () => {
        const { loadDiscover } = await import('./useDiscover');
        getDiscover.mockResolvedValueOnce({
            tags: [],
            people: [{ _id: 'me' }, { _id: 'other' }],
        });

        expect((await loadDiscover('me')).people).toEqual([{ _id: 'other' }]);
    });
});
