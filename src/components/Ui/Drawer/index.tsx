'use client';

import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';

import CrossIcon from '../../../assets/svg/cross-icon.svg';
import IconButton from '../IconButton';
import { useLayer } from '../layers';
import { useOverlayPresence } from '../useOverlayEnter';
import { lockPageScroll, unlockPageScroll } from '../scrollLock';
import { useSheetDrag } from './useSheetDrag';

import './Drawer.scss';

const PORTAL_ROOT = 'app-layout';

type DrawerProps = {
    open: boolean;
    onClose: () => void;
    title?: React.ReactNode;
    subtitle?: React.ReactNode;
    footer?: React.ReactNode;
    size?: 'small' | 'medium' | 'large';
    className?: string;
    children?: React.ReactNode;
};

/**
 * Side panel for detailed settings and entity details. Slides in from the
 * right over a blurred backdrop; Escape and a click on the backdrop close it.
 * On phones it is a bottom sheet that can also be pulled down by its top.
 */
const Drawer = ({
    open,
    onClose,
    title,
    subtitle,
    footer,
    size = 'medium',
    className = '',
    children,
}: DrawerProps) => {
    const { mounted, visible } = useOverlayPresence(open);
    const zIndex = useLayer(open, onClose);
    const titleId = useId();
    const panelRef = useRef<HTMLDivElement | null>(null);
    const backdropRef = useRef<HTMLButtonElement | null>(null);
    const dragHandlers = useSheetDrag({
        panelRef,
        backdropRef,
        visible,
        onClose,
    });

    useEffect(() => {
        if (!open) {
            return;
        }

        lockPageScroll();
        const previous = document.activeElement as HTMLElement | null;
        panelRef.current?.focus({ preventScroll: true });

        return () => {
            unlockPageScroll();
            previous?.focus?.({ preventScroll: true });
        };
    }, [open]);

    if (!mounted || typeof document === 'undefined') {
        return null;
    }

    const root = document.getElementById(PORTAL_ROOT) ?? document.body;

    return createPortal(
        <div
            className={`drawer${visible ? ' drawer_visible' : ''}`}
            style={{ zIndex }}
        >
            <button
                ref={backdropRef}
                type="button"
                tabIndex={-1}
                aria-hidden="true"
                className="drawer_backdrop"
                onClick={onClose}
            />
            <div
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={title ? titleId : undefined}
                tabIndex={-1}
                className={`drawer_panel drawer_panel_${size} ${className}`.trim()}
            >
                <header className="drawer_header" {...dragHandlers}>
                    <span className="drawer_handle" aria-hidden="true" />
                    <div className="drawer_header_copy">
                        {title ? (
                            <p id={titleId} className="drawer_title">
                                {title}
                            </p>
                        ) : null}
                        {subtitle ? (
                            <p className="drawer_subtitle">{subtitle}</p>
                        ) : null}
                    </div>
                    <IconButton label="Close" onClick={onClose}>
                        <CrossIcon />
                    </IconButton>
                </header>
                <div className="drawer_body">{children}</div>
                {footer ? (
                    <footer className="drawer_footer">{footer}</footer>
                ) : null}
            </div>
        </div>,
        root,
    );
};

export default Drawer;
