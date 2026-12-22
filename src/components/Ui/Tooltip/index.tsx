'use client';

import { useState } from 'react';
import {
    FloatingPortal,
    autoUpdate,
    flip,
    offset,
    shift,
    useFloating,
    useFocus,
    useHover,
    useInteractions,
    useRole,
    useTransitionStyles,
    safePolygon,
} from '@floating-ui/react';

import './Tooltip.scss';

const PORTAL_ROOT = 'app-layout';

const getSlideTransform = (side: any) =>
    side === 'bottom' ? 'translateY(-4px)' : 'translateY(4px)';

const Tooltip = ({
    text,
    children,
    className,
    clickable = false,
    disabled = false,
}: any) => {
    const [open, setOpen] = useState<any>(false);
    const [suppressed, setSuppressed] = useState<any>(false);

    const { refs, floatingStyles, context } = useFloating({
        open,
        onOpenChange: setOpen,
        placement: 'top',
        strategy: 'fixed',
        middleware: [offset(8), flip(), shift({ padding: 8 })],
        whileElementsMounted: autoUpdate,
    });

    const { isMounted, styles: transitionStyles } = useTransitionStyles(
        context,
        {
            duration:
                typeof window !== 'undefined' &&
                window.matchMedia('(prefers-reduced-motion: reduce)').matches
                    ? 0
                    : 300,
            initial: ({ side }: any) => ({
                opacity: 0,
                transform: getSlideTransform(side),
            }),
            open: {
                opacity: 1,
                transform: 'translateY(0)',
            },
            close: ({ side }: any) => ({
                opacity: 0,
                transform: getSlideTransform(side),
            }),
        },
    );

    const hover = useHover(context, {
        enabled: !suppressed,
        mouseOnly: true,
        handleClose: safePolygon({ buffer: 4 }),
        delay: { open: 80, close: 0 },
    });
    // Keyboard users get the tooltip on focus-visible, not on mouse focus.
    const focus = useFocus(context, {
        enabled: !suppressed,
        visibleOnly: true,
    });
    const role = useRole(context, { role: 'tooltip' });
    const { getReferenceProps, getFloatingProps } = useInteractions([
        hover,
        focus,
        role,
    ]);

    const portalRoot =
        typeof document === 'undefined'
            ? null
            : document.getElementById(PORTAL_ROOT);

    return (
        <>
            <span
                className={`tooltip_wrapper ${className || ''} ${clickable ? 'clickable' : ''}`}
                ref={refs.setReference}
                {...getReferenceProps({
                    onClick: () => {
                        setOpen(false);
                        setSuppressed(true);
                    },
                    onPointerLeave: () => setSuppressed(false),
                })}
            >
                {children}
            </span>
            {isMounted && !disabled ? (
                <FloatingPortal root={portalRoot ?? undefined}>
                    <div
                        ref={refs.setFloating}
                        style={floatingStyles}
                        className="tooltip_shell"
                        {...getFloatingProps()}
                    >
                        <div className="tooltip" style={transitionStyles}>
                            <p className="tooltip_text">{text}</p>
                        </div>
                    </div>
                </FloatingPortal>
            ) : null}
        </>
    );
};

export default Tooltip;
