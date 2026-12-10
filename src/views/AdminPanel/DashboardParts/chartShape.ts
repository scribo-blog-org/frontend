/**
 * A chart without its size: points at `at` (0..1 from left to right) and the
 * height of every line there (0..1 of `max`). Periods differ in the number of
 * points, so one chart turns into another through this shape.
 */
export type ChartShape = {
    max: number;
    at: number[];
    lines: Record<string, number[]>;
};

/** Even, so the middle grid line is a whole number too. */
const evenCeil = (value: number) => Math.max(2, Math.ceil(value / 2) * 2);

export const positionOf = (index: number, length: number) =>
    length > 1 ? index / (length - 1) : 0;

export const shapeOf = (series: any[], keys: string[]): ChartShape => {
    const max = evenCeil(
        Math.max(
            0,
            ...series.flatMap((point) =>
                keys.map((key) => Number(point[key] || 0)),
            ),
        ),
    );

    return {
        max,
        at: series.map((_, index) => positionOf(index, series.length)),
        lines: Object.fromEntries(
            keys.map((key) => [
                key,
                series.map((point) => Number(point[key] || 0) / max),
            ]),
        ),
    };
};

/** The same chart lying on the axis: where the first one grows from. */
export const flatShape = (shape: ChartShape): ChartShape => ({
    max: 0,
    at: shape.at,
    lines: Object.fromEntries(
        Object.entries(shape.lines).map(([key, values]) => [
            key,
            values.map(() => 0),
        ]),
    ),
});

/** Height of a line at any position, between the points as well. */
export const heightAt = (shape: ChartShape, key: string, position: number) => {
    const { at } = shape;
    const values = shape.lines[key] ?? [];

    if (!values.length) {
        return 0;
    }

    const right = at.findIndex((item) => item >= position);
    if (right === -1) {
        return values[values.length - 1];
    }
    if (right === 0) {
        return values[0];
    }

    const left = right - 1;
    const share = (position - at[left]) / (at[right] - at[left]);
    return values[left] + (values[right] - values[left]) * share;
};

/**
 * In between two charts. It keeps the points of both, so the first frame looks
 * exactly like `from` and the last one exactly like `to`.
 */
export const mixShapes = (
    from: ChartShape,
    to: ChartShape,
    progress: number,
): ChartShape => {
    const at = [...new Set([...from.at, ...to.at])].sort((a, b) => a - b);

    return {
        max: from.max + (to.max - from.max) * progress,
        at,
        lines: Object.fromEntries(
            Object.keys(to.lines).map((key) => [
                key,
                at.map((position) => {
                    const start = heightAt(from, key, position);
                    return (
                        start + (heightAt(to, key, position) - start) * progress
                    );
                }),
            ]),
        ),
    };
};
