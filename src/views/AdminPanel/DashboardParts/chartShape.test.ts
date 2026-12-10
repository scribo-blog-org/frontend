import { describe, expect, it } from 'vitest';

import { flatShape, heightAt, mixShapes, shapeOf } from './chartShape';

const week = shapeOf(
    [{ visits: 0 }, { visits: 10 }, { visits: 5 }],
    ['visits'],
);
const day = shapeOf([{ visits: 4 }, { visits: 2 }], ['visits']);

describe('chartShape', () => {
    it('scales values to an even maximum', () => {
        expect(week.max).toBe(10);
        expect(week.lines.visits).toEqual([0, 1, 0.5]);
        expect(shapeOf([{ visits: 7 }], ['visits']).max).toBe(8);
        expect(shapeOf([{ visits: 0 }], ['visits']).max).toBe(2);
    });

    it('reads heights between the points', () => {
        expect(heightAt(week, 'visits', 0.25)).toBe(0.5);
        expect(heightAt(week, 'visits', 1)).toBe(0.5);
        expect(heightAt(shapeOf([], ['visits']), 'visits', 0.5)).toBe(0);
    });

    it('starts as the old chart and ends as the new one', () => {
        const positions = [0, 0.25, 0.5, 0.75, 1];
        const heights = (shape: any) =>
            positions.map((position) => heightAt(shape, 'visits', position));

        expect(heights(mixShapes(week, day, 0))).toEqual(heights(week));
        expect(heights(mixShapes(week, day, 1))).toEqual(heights(day));
        expect(mixShapes(week, day, 0.5).max).toBe(7);
    });

    it('grows from the axis', () => {
        expect(flatShape(week).lines.visits).toEqual([0, 0, 0]);
    });
});
