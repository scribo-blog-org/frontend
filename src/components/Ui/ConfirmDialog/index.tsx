'use client';

import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

import WarningIcon from '../../../assets/svg/warning-icon.svg';
import ActionButton from '../ActionButton';
import DangerButton from '../DangerButton';
import PrimaryButton from '../PrimaryButton';
import { useLayer } from '../layers';
import { lockPageScroll, unlockPageScroll } from '../scrollLock';
import { useOverlayPresence } from '../useOverlayEnter';

import '../ModalWindow/ModalWindow.scss';

type ConfirmDialogProps = {
    open: boolean;
    title: string;
    text: ReactNode;
    cancelLabel: string;
    confirmLabel: string;
    /** `danger` (default) for anything that removes or discards. */
    tone?: 'danger' | 'primary';
    icon?: ReactNode;
    onCancel: () => void;
    onConfirm: () => void;
};

/**
 * Confirmation on top of an open modal. The global modal has a single slot, so
 * this one is its own layer with the same window: what is under it stays
 * mounted and keeps its state.
 */
const ConfirmDialog = ({
    open,
    title,
    text,
    cancelLabel,
    confirmLabel,
    tone = 'danger',
    icon = <WarningIcon />,
    onCancel,
    onConfirm,
}: ConfirmDialogProps) => {
    const { mounted, visible } = useOverlayPresence(open);
    const zIndex = useLayer(open, onCancel);
    const bodyRef = useRef<HTMLDivElement>(null);
    const titleId = useId();
    const textId = useId();

    useEffect(() => {
        if (!open) {
            return;
        }
        lockPageScroll();
        return unlockPageScroll;
    }, [open]);

    useEffect(() => {
        if (visible) {
            bodyRef.current?.focus({ preventScroll: true });
        }
    }, [visible]);

    if (!mounted) {
        return null;
    }

    return createPortal(
        <div
            className={`modal_window${visible && open ? ' visible' : ''}`}
            style={{ zIndex }}
        >
            <button
                type="button"
                tabIndex={-1}
                aria-hidden="true"
                className="modal_window_background"
                onClick={onCancel}
            />
            <div
                ref={bodyRef}
                role="alertdialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={textId}
                tabIndex={-1}
                className="modal_window_body modal_window_body_small"
            >
                <div className="modal_window_body_title">
                    <span className="modal_window_body_title_icon">{icon}</span>
                    <div className="modal_window_body_title_copy">
                        <p
                            id={titleId}
                            className="modal_window_body_title_text"
                        >
                            {title}
                        </p>
                        <p
                            id={textId}
                            className="modal_window_body_title_subtitle"
                        >
                            {text}
                        </p>
                    </div>
                </div>
                <div className="modal_window_body_footer modal_window_body_footer_only">
                    <div className="modal_window_body_footer_actions">
                        <ActionButton onClick={onCancel}>
                            {cancelLabel}
                        </ActionButton>
                        {tone === 'primary' ? (
                            <PrimaryButton onClick={onConfirm}>
                                {confirmLabel}
                            </PrimaryButton>
                        ) : (
                            <DangerButton isActive={true} onClick={onConfirm}>
                                {confirmLabel}
                            </DangerButton>
                        )}
                    </div>
                </div>
            </div>
        </div>,
        document.getElementById('app-layout') ?? document.body,
    );
};

export default ConfirmDialog;
