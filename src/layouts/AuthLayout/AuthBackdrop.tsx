'use client';

import { useEffect, useRef } from 'react';

/**
 * Background of the auth pages: a dotted page and one large line drawing
 * around the form. Each step has its own drawing; when the step changes the
 * old one is erased along its stroke and the new one is drawn in, like a pen.
 *
 * The cursor bends the page: dots and lines near it are pushed outwards and
 * the dots light up. Every offset (the push and the slow drift) is a smooth
 * function of the point's position only, so points that meet (a corner, the
 * two ends of a closed outline) always move together and lines never tear.
 *
 * Shapes are SVG paths in a 180 × 112 box centred on 0,0 (the panel is
 * scaled to fit it). The form card covers about x ±34 and y ±40, so each
 * drawing sits off-centre and keeps its recognisable parts outside the card:
 * one object at a slant, not a symmetric frame around the form.
 *
 * A drawing is a list of groups; a group's paths are drawn in its own frame,
 * then turned by `rotate` degrees and moved by `x`, `y`. Paths are drawn in
 * order, so list them in the order a hand would draw them.
 */
type ShapeGroup = {
    paths: readonly string[];
    rotate?: number;
    x?: number;
    y?: number;
};

export const AUTH_SHAPES = {
    // Log in: coming back in. A doorway on the right, open on its left
    // side, and an arrow that swings up from the bottom left, runs behind
    // the form and goes in through the gap.
    door: [
        {
            paths: [
                'M54,-26 L54,-44 L82,-44 L82,46 L54,46 L54,28',
                'M-88,34 C-76,34 -68,2 -46,2 L70,2',
                'M60,-8 L70,2 L60,12',
            ],
        },
    ],
    // Sign up, step 1: a paper plane taking off.
    plane: [
        {
            paths: [
                'M-60,10 L66,-40 L14,40 L-2,18 Z',
                'M66,-40 L-2,18 L-8,38 L8,28',
                'M-80,34 C-72,42 -62,40 -58,30',
            ],
        },
    ],
    // Sign up, step 2: the letter with the code has landed, top right; its
    // flight path comes in from the bottom left behind the form.
    letter: [
        {
            paths: ['M-86,42 C-72,52 -54,42 -42,30 S6,2 36,4'],
        },
        {
            rotate: -12,
            x: 62,
            y: -22,
            paths: [
                'M-26,-17 L26,-17 L26,17 L-26,17 Z',
                'M-26,-17 L0,4 L26,-17',
                'M-26,17 L-7,2',
                'M26,17 L7,2',
            ],
        },
    ],
    // Sign up, step 3: a pencil signing your name, since this step is about
    // you. The signature is bottom left, the pencil runs up behind the form.
    profile: [
        {
            paths: [
                'M-88,32 C-84,22 -77,22 -79,30 C-81,38 -76,41 -72,33 C-70,28 -66,29 -66,34 C-66,39 -62,37 -59,33',
            ],
        },
        {
            rotate: -28,
            x: 4,
            y: 2,
            paths: [
                'M-64,-1.6 L-70,0 L-64,1.6',
                'M-52,-4.5 L-70,0 L-52,4.5',
                'M-52,-4.5 L62,-4.5 L62,4.5 L-52,4.5 Z',
                'M54,-4.5 L54,4.5',
                'M62,-4.5 L68,-4.5 Q72,0 68,4.5 L62,4.5',
            ],
        },
    ],
    // Forgot password: a key across the page, its bow bottom left and the
    // bit top right, with a little shine by the bow.
    key: [
        {
            rotate: -22,
            y: 4,
            paths: [
                'M-49.35,-3 A13,13 0 1 0 -49.35,3',
                'M-49.35,3 L48,3 L48,10 L54,10 L54,6 L60,6 L60,10 L66,10 L66,3 L70,3 L70,-3 L-49.35,-3',
                'M-62,0 A4,4 0 1 1 -70,0 A4,4 0 1 1 -62,0',
            ],
        },
        {
            paths: ['M-73,44 L-77,49', 'M-78,36 L-84,38', 'M-65,47 L-66,53'],
        },
    ],
} as const satisfies Record<string, readonly ShapeGroup[]>;

export type AuthShape = keyof typeof AUTH_SHAPES;

const BOX_W = 180;
const BOX_H = 112;
const SAMPLE_STEP = 0.75; // box units between points of a stroke
const GRID_STEP = 28;

const DRAW_MS = 1100;
const DRAW_DELAY_MS = 180;
const ERASE_MS = 520;

// Cursor lens: points are pushed out most at LENS_RADIUS from the cursor,
// not at all under it or far away. LENS_PUSH stays small enough for the
// mapping never to fold, so a line can bend but not kink.
const LENS_RADIUS = 80;
const LENS_PUSH = 22;

// The page wakes up slowly when the cursor comes onto it (from the form card
// or from outside) and settles a little faster when it leaves.
const LENS_WAKE_MS = 400;
const LENS_SETTLE_MS = 600;

// While the cursor is over the form card the page stays calm.
const CALM_OVER = '.auth-layout_column';

type Stroke = { points: Float32Array; lengths: Float32Array; length: number };
type Drawing = { strokes: Stroke[]; length: number };

function sampleShape(shape: AuthShape): Drawing {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.style.position = 'absolute';
    svg.style.visibility = 'hidden';
    document.body.appendChild(svg);

    const strokes = (AUTH_SHAPES[shape] as readonly ShapeGroup[]).flatMap(
        (group) => {
            const angle = ((group.rotate ?? 0) * Math.PI) / 180;
            const cos = Math.cos(angle);
            const sin = Math.sin(angle);
            const dx = group.x ?? 0;
            const dy = group.y ?? 0;

            return group.paths.map((d) => {
                const path = document.createElementNS(ns, 'path');
                path.setAttribute('d', d);
                svg.appendChild(path);
                const length = path.getTotalLength();
                const count = Math.max(2, Math.ceil(length / SAMPLE_STEP) + 1);
                const points = new Float32Array(count * 2);
                const lengths = new Float32Array(count);
                for (let i = 0; i < count; i++) {
                    const at = (length * i) / (count - 1);
                    const { x, y } = path.getPointAtLength(at);
                    points[i * 2] = x * cos - y * sin + dx;
                    points[i * 2 + 1] = x * sin + y * cos + dy;
                    lengths[i] = at;
                }
                return { points, lengths, length };
            });
        },
    );

    svg.remove();
    return {
        strokes,
        length: strokes.reduce((sum, s) => sum + s.length, 0),
    };
}

const easeInOut = (t: number) =>
    t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
// Flat at both ends: the reaction starts from rest and comes to rest.
const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

export default function AuthBackdrop({ shape }: { shape: AuthShape }) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const shapeRef = useRef(shape);
    const setShapeRef = useRef<(next: AuthShape) => void>(() => {});

    useEffect(() => {
        shapeRef.current = shape;
        setShapeRef.current(shape);
    }, [shape]);

    useEffect(() => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx) {
            return;
        }

        const reduceMotion = window.matchMedia(
            '(prefers-reduced-motion: reduce)',
        ).matches;

        let width = 0;
        let height = 0;
        let scale = 1;
        let color = '#fff';
        let colorCheckedAt = 0;
        let now = performance.now();

        // Where the pointer is, and a softened copy the lens follows, so the
        // page eases after the cursor instead of snapping to it.
        const pointer = { x: 0, y: 0, active: false };
        // `wake` moves linearly in time towards 1 or 0; `strength` is its
        // eased value, so the reaction grows in gently instead of jumping.
        const lens = { x: 0, y: 0, wake: 0, strength: 0 };
        let lastTime = now;

        let current = {
            drawing: sampleShape(shapeRef.current),
            name: shapeRef.current,
            since: now,
        };
        let leaving: { drawing: Drawing; since: number; from: number } | null =
            null;

        const drawnShare = (since: number) =>
            reduceMotion
                ? 1
                : easeInOut(clamp01((now - since - DRAW_DELAY_MS) / DRAW_MS));

        setShapeRef.current = (next) => {
            if (next === current.name) {
                return;
            }
            // Erase whatever part of the old drawing is on the page.
            const shown = drawnShare(current.since);
            leaving =
                reduceMotion || shown <= 0
                    ? null
                    : { drawing: current.drawing, since: now, from: shown };
            current = { drawing: sampleShape(next), name: next, since: now };
        };

        const resize = () => {
            const rect = canvas.getBoundingClientRect();
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            width = rect.width;
            height = rect.height;
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            scale = Math.min(width / BOX_W, height / BOX_H);
        };

        const onPointerMove = (event: PointerEvent) => {
            const rect = canvas.getBoundingClientRect();
            pointer.x = event.clientX - rect.left;
            pointer.y = event.clientY - rect.top;
            const overCard =
                event.target instanceof Element &&
                event.target.closest(CALM_OVER) !== null;
            pointer.active =
                event.pointerType === 'mouse' &&
                !overCard &&
                pointer.x >= 0 &&
                pointer.y >= 0 &&
                pointer.x <= rect.width &&
                pointer.y <= rect.height;
            if (lens.strength < 0.01) {
                lens.x = pointer.x;
                lens.y = pointer.y;
            }
        };
        const onPointerLeave = () => {
            pointer.active = false;
        };

        // Offset of a screen point: the cursor lens plus a slow drift. Both
        // depend on the position only. `out[2]` is how close the lens is.
        const out = new Float32Array(3);
        const offset = (x: number, y: number, t: number) => {
            let dx = 0;
            let dy = 0;
            let near = 0;
            if (lens.strength > 0.001) {
                const ox = x - lens.x;
                const oy = y - lens.y;
                const falloff = Math.exp(
                    -(ox * ox + oy * oy) / (2 * LENS_RADIUS * LENS_RADIUS),
                );
                const push =
                    ((LENS_PUSH * Math.SQRT2 * 1.1658) / LENS_RADIUS) *
                    falloff *
                    lens.strength;
                dx += ox * push;
                dy += oy * push;
                near = falloff * lens.strength;
            }
            if (!reduceMotion) {
                dx += Math.sin(y * 0.011 + t * 0.5) * 1.6;
                dy += Math.sin(x * 0.009 - t * 0.4) * 1.6;
            }
            out[0] = x + dx;
            out[1] = y + dy;
            out[2] = near;
            return out;
        };

        const drawGrid = (t: number) => {
            const startX = (width % GRID_STEP) / 2;
            const startY = (height % GRID_STEP) / 2;
            ctx.fillStyle = color;
            for (let x = startX; x <= width; x += GRID_STEP) {
                for (let y = startY; y <= height; y += GRID_STEP) {
                    const [px, py, near] = offset(x, y, t);
                    const size = 1.2 + near * 1.2;
                    ctx.globalAlpha = 0.07 + near * 0.35;
                    ctx.fillRect(px - size / 2, py - size / 2, size, size);
                }
            }
        };

        // Draws the part of a drawing between two shares of its total
        // length, stroke after stroke, so it is drawn and erased in order.
        const drawRange = (
            drawing: Drawing,
            from: number,
            to: number,
            t: number,
        ) => {
            if (to <= from) {
                return null;
            }
            const cx = width / 2;
            const cy = height / 2;
            const start = from * drawing.length;
            const end = to * drawing.length;
            let tip: [number, number] | null = null;
            let offsetLength = 0;

            ctx.beginPath();
            for (const stroke of drawing.strokes) {
                const a = start - offsetLength;
                const b = end - offsetLength;
                offsetLength += stroke.length;
                if (b <= 0 || a >= stroke.length) {
                    continue;
                }
                const { points, lengths } = stroke;
                let moved = false;
                for (let i = 0; i < lengths.length; i++) {
                    if (lengths[i] < a && i < lengths.length - 1) {
                        if (lengths[i + 1] <= a) {
                            continue;
                        }
                    }
                    if (lengths[i] > b && i > 0 && lengths[i - 1] >= b) {
                        break;
                    }
                    const [x, y] = offset(
                        points[i * 2] * scale + cx,
                        points[i * 2 + 1] * scale + cy,
                        t,
                    );
                    if (moved) {
                        ctx.lineTo(x, y);
                    } else {
                        ctx.moveTo(x, y);
                        moved = true;
                    }
                    tip = [x, y];
                }
            }
            ctx.stroke();
            return tip;
        };

        const readColor = () => {
            if (now - colorCheckedAt > 500) {
                color = getComputedStyle(canvas).color;
                colorCheckedAt = now;
            }
        };

        let frame = 0;
        const render = (time: number) => {
            now = time;
            const t = time / 1000;
            // Capped so a tab coming back from the background does not jump.
            const dt = Math.min(time - lastTime, 64);
            lastTime = time;
            readColor();

            const follow = 0.14;
            lens.x += (pointer.x - lens.x) * follow;
            lens.y += (pointer.y - lens.y) * follow;
            lens.wake = clamp01(
                pointer.active
                    ? lens.wake + dt / LENS_WAKE_MS
                    : lens.wake - dt / LENS_SETTLE_MS,
            );
            lens.strength = smoother(lens.wake);

            ctx.clearRect(0, 0, width, height);
            drawGrid(t);

            ctx.strokeStyle = color;
            ctx.lineWidth = 1.4;
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';

            if (leaving) {
                const erased = easeInOut(
                    clamp01((now - leaving.since) / ERASE_MS),
                );
                ctx.globalAlpha = 0.5;
                drawRange(
                    leaving.drawing,
                    erased * leaving.from,
                    leaving.from,
                    t,
                );
                if (erased >= 1) {
                    leaving = null;
                }
            }

            const drawn = drawnShare(current.since);
            ctx.globalAlpha = 0.5;
            const tip = drawRange(current.drawing, 0, drawn, t);

            // The pen: a dot at the head of the line while it is drawn.
            if (tip && drawn > 0 && drawn < 1) {
                ctx.globalAlpha = 0.9 * Math.sin(drawn * Math.PI) ** 0.5;
                ctx.fillStyle = color;
                ctx.beginPath();
                ctx.arc(tip[0], tip[1], 2.4, 0, Math.PI * 2);
                ctx.fill();
            }

            ctx.globalAlpha = 1;
            frame = requestAnimationFrame(render);
        };

        const observer = new ResizeObserver(resize);
        observer.observe(canvas);
        resize();
        window.addEventListener('pointermove', onPointerMove, {
            passive: true,
        });
        document.documentElement.addEventListener(
            'pointerleave',
            onPointerLeave,
        );
        frame = requestAnimationFrame(render);

        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
            window.removeEventListener('pointermove', onPointerMove);
            document.documentElement.removeEventListener(
                'pointerleave',
                onPointerLeave,
            );
            setShapeRef.current = () => {};
        };
    }, []);

    return (
        <canvas ref={canvasRef} className="auth-backdrop" aria-hidden="true" />
    );
}
