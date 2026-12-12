'use client';

import {
    createContext,
    useContext,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';

import './AuthLayout.scss';

import PageTransition from '../PageTransition';
import AuthBackdrop, { type AuthShape } from './AuthBackdrop';

export type AuthArt = AuthShape;

const AuthSceneContext = createContext<(art: AuthArt) => void>(() => {});

/**
 * Route-group frame for /auth/*: fills the main panel edge to edge and keeps
 * the animated background mounted across pages and steps, so moving between
 * them morphs the drawing instead of restarting it.
 */
export function AuthContainer({ children }: { children: React.ReactNode }) {
    const [art, setArt] = useState<AuthArt>('write');

    return (
        <AuthSceneContext.Provider value={setArt}>
            <div className="auth-container">
                <AuthBackdrop shape={art} />
                <PageTransition>{children}</PageTransition>
            </div>
        </AuthSceneContext.Provider>
    );
}

export type AuthDirection = 'forward' | 'back';

const SWAP_MS = 320;
const SWAP_EASING = 'cubic-bezier(0.2, 0.7, 0.2, 1)';

/** The step that just unmounted, waiting for the next one to animate it. */
let leaving: {
    column: HTMLElement;
    form: HTMLElement;
    top: number;
    left: number;
    width: number;
    height: number;
} | null = null;

/**
 * Turns the page between steps. Each step is its own component, so the old
 * one is gone by the time the new one mounts: on unmount the step leaves a
 * copy of its form behind, and the next step (if it came with a direction)
 * slides that copy out the opposite way while its own form slides in, and
 * eases the card from the old height to the new one. Page changes (no
 * direction) just drop the copy.
 */
function useStepSwap(
    columnRef: React.RefObject<HTMLDivElement | null>,
    direction?: AuthDirection,
) {
    useLayoutEffect(() => {
        const column = columnRef.current;
        const previous = leaving;
        leaving = null;

        const reduceMotion = window.matchMedia(
            '(prefers-reduced-motion: reduce)',
        ).matches;

        // Strict Mode re-runs this effect on the same column: not a step change.
        if (
            column &&
            previous &&
            previous.column !== column &&
            direction &&
            !reduceMotion
        ) {
            const ghost = previous.form;
            ghost.setAttribute('aria-hidden', 'true');
            ghost.setAttribute('inert', '');
            ghost.classList.add('auth-layout_ghost');
            Object.assign(ghost.style, {
                top: `${previous.top}px`,
                left: `${previous.left}px`,
                width: `${previous.width}px`,
            });
            column.classList.add('auth-layout_column_swapping');
            column.appendChild(ghost);

            const shift = direction === 'forward' ? -48 : 48;
            ghost.animate(
                [
                    { opacity: 1, transform: 'translateX(0)' },
                    { opacity: 0, transform: `translateX(${shift}px)` },
                ],
                {
                    duration: SWAP_MS * 0.75,
                    easing: SWAP_EASING,
                    fill: 'forwards',
                },
            );

            const height = column.offsetHeight;
            if (Math.abs(height - previous.height) > 1) {
                column.animate(
                    [
                        { height: `${previous.height}px` },
                        { height: `${height}px` },
                    ],
                    { duration: SWAP_MS, easing: SWAP_EASING },
                );
            }

            // Not tied to this effect's cleanup: Strict Mode runs that right
            // away, and the swap must still play out. If the step unmounts
            // first, the copy leaves with the column.
            window.setTimeout(() => {
                ghost.remove();
                column.classList.remove('auth-layout_column_swapping');
            }, SWAP_MS);
        }

        return () => {
            if (column) {
                stash(column);
            }
        };
    }, [columnRef, direction]);
}

function stash(column: HTMLElement) {
    const form = column.querySelector<HTMLElement>(
        ':scope > form:not(.auth-layout_ghost)',
    );
    if (!form) {
        leaving = null;
        return;
    }
    leaving = {
        column,
        form: form.cloneNode(true) as HTMLElement,
        top: form.offsetTop,
        left: form.offsetLeft,
        width: form.offsetWidth,
        height: column.offsetHeight,
    };
}

/**
 * Sign-in, sign-up and password reset: the form in the middle of the panel
 * on a card, with the step's drawing behind it (see AuthBackdrop, wide
 * screens only). The form column owns all spacing; pages only pass the
 * content.
 *
 * `direction` says where the current step came from: a newly mounted form
 * slides in from the right (forward) or from the left (back), like turning
 * a page. Without it the form just fades in.
 */
export default function AuthLayout({
    art,
    direction,
    children,
}: {
    art: AuthArt;
    direction?: AuthDirection;
    children: React.ReactNode;
}) {
    const setScene = useContext(AuthSceneContext);
    const columnRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setScene(art);
    }, [art, setScene]);

    useStepSwap(columnRef, direction);

    return (
        <div className="auth-layout">
            <section className="auth-layout_form">
                <div
                    ref={columnRef}
                    className={`auth-layout_column${
                        direction ? ` auth-layout_column_${direction}` : ''
                    }`}
                >
                    {children}
                </div>
            </section>
        </div>
    );
}
