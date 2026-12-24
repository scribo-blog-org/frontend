'use client';

import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';

import CrossIcon from '../../../assets/svg/cross-icon.svg';
import IconButton from '../IconButton';
import { ModalFooterContext } from '../ModalFooter';
import { useLayer } from '../layers';
import { lockPageScroll, unlockPageScroll } from '../scrollLock';

import './ModalWindow.scss';

// The content is swapped once it has mostly faded out.
const SWAP_MS = 180;
// --dur and a few frames: the timer starts before the transition does.
const CLOSE_MS = 340;
// Height changes animate only right after one modal is swapped for another.
// Content that loads inside an open modal resizes it at once, so the window
// never "stretches" while a list is loading.
const SWAP_RESIZE_WINDOW_MS = 420;

const SIZES = new Set(['small', 'medium', 'large']);
const TYPES = new Set(['dialog', 'window']);

/**
 * Global modal. Open it with `showModalWindow({...})` from AppContext.
 *
 * The box depends on `type` and `size`, never on what loads inside:
 * - `type: 'dialog'` (default) is a short question or note. `size` sets the
 *   width, the fixed text sets the height.
 * - `type: 'window'` is for forms, lists and steps. `size` sets both the width
 *   and the height; longer content scrolls, the footer stays at the bottom.
 *
 * Options: `title`, `subtitle`, `icon`, `content`, `footer`, `type`,
 * `size` ('small' | 'medium' | 'large'), `hideHeader`, `showCloseButton`,
 * `closeOnEscape` (default true), `closeFunc`, `beforeClose` (return false to
 * keep the modal open when the user tries to close it).
 */
const ModalWindow = ({
    modalWindow,
    showModalWindow,
    modalCloseRequest,
    dismissKey,
}: any) => {
    const [isVisible, setIsVisible] = useState<any>(false);
    const [activeModal, setActiveModal] = useState<any>(modalWindow || null);
    const [isSwapping, setIsSwapping] = useState<any>(false);
    const [contentHeight, setContentHeight] = useState<any>(null);
    const [animateHeight, setAnimateHeight] = useState<boolean>(false);
    const closeTimeoutRef = useRef<any>(null);
    const contentRef = useRef<any>(null);
    const [footerSlot, setFooterSlot] = useState<HTMLElement | null>(null);
    const lockedRef = useRef(false);

    const closeModalWindow = useCallback(() => {
        if (closeTimeoutRef.current) {
            clearTimeout(closeTimeoutRef.current);
            closeTimeoutRef.current = null;
        }

        setIsVisible(false);

        const closeFunc = modalWindow?.closeFunc;

        closeTimeoutRef.current = setTimeout(() => {
            if (lockedRef.current) {
                lockedRef.current = false;
                unlockPageScroll();
            }

            if (closeFunc) {
                try {
                    closeFunc();
                } catch (e: any) {
                    console.error(e);
                }
            }

            showModalWindow(false);
            setActiveModal(null);
            setIsSwapping(false);
            setContentHeight(null);
            closeTimeoutRef.current = null;
        }, CLOSE_MS);
    }, [modalWindow, showModalWindow]);

    const openModalWindow = useCallback(() => {
        if (closeTimeoutRef.current) {
            clearTimeout(closeTimeoutRef.current);
            closeTimeoutRef.current = null;
        }

        if (!lockedRef.current) {
            lockedRef.current = true;
            lockPageScroll();
        }

        setIsVisible(true);
    }, []);

    // Closes started by the user (backdrop, close button, Escape) ask the
    // modal first: `beforeClose` returning false keeps it open, e.g. to
    // confirm discarding unsaved changes inside the same modal.
    const requestUserClose = useCallback(() => {
        if (activeModal?.beforeClose?.() === false) {
            return;
        }
        closeModalWindow();
    }, [activeModal, closeModalWindow]);

    const isOpen = Boolean(isVisible && activeModal);
    const zIndex = useLayer(isOpen, () => {
        if (activeModal?.closeOnEscape !== false) {
            requestUserClose();
        }
    });

    useEffect(() => {
        if (dismissKey == null) {
            return;
        }
        closeModalWindow();
    }, [dismissKey, closeModalWindow]);

    useEffect(() => {
        if (modalWindow) {
            openModalWindow();
        } else {
            closeModalWindow();
        }
    }, [modalWindow, openModalWindow, closeModalWindow]);

    const prevCloseReqRef = useRef(modalCloseRequest);

    useEffect(() => {
        if (modalCloseRequest !== prevCloseReqRef.current) {
            prevCloseReqRef.current = modalCloseRequest;

            if (modalWindow) {
                closeModalWindow();
            }
        }
    }, [modalCloseRequest, modalWindow, closeModalWindow]);

    useEffect(() => {
        return () => {
            if (closeTimeoutRef.current) {
                clearTimeout(closeTimeoutRef.current);
                closeTimeoutRef.current = null;
            }

            if (lockedRef.current) {
                lockedRef.current = false;
                unlockPageScroll();
            }
        };
    }, []);

    useEffect(() => {
        if (!modalWindow || modalWindow === activeModal) {
            return;
        }

        if (!activeModal) {
            setActiveModal(modalWindow);
            return;
        }

        setIsSwapping(true);

        const timer = setTimeout(() => {
            setActiveModal(modalWindow);
            setIsSwapping(false);
            setAnimateHeight(true);
        }, SWAP_MS);

        return () => clearTimeout(timer);
    }, [modalWindow, activeModal]);

    useEffect(() => {
        if (!animateHeight) {
            return;
        }

        const timer = setTimeout(
            () => setAnimateHeight(false),
            SWAP_RESIZE_WINDOW_MS,
        );

        return () => clearTimeout(timer);
    }, [activeModal, animateHeight]);

    useLayoutEffect(() => {
        const node = contentRef.current;

        if (!activeModal || !node || typeof ResizeObserver === 'undefined') {
            setContentHeight(null);
            return;
        }

        const measure = () => setContentHeight(node.scrollHeight);

        measure();

        const observer = new ResizeObserver(measure);
        observer.observe(node);

        return () => observer.disconnect();
    }, [activeModal]);

    const size = SIZES.has(activeModal?.size) ? activeModal.size : 'medium';
    const type = TYPES.has(activeModal?.type) ? activeModal.type : 'dialog';

    return (
        <div
            className={`modal_window ${isOpen ? 'visible' : ''}`}
            style={{ zIndex }}
            aria-hidden={!isOpen}
        >
            <button
                type="button"
                tabIndex={-1}
                aria-hidden="true"
                onClick={requestUserClose}
                className="modal_window_background"
            />

            <div
                role="dialog"
                aria-modal="true"
                aria-label={
                    typeof activeModal?.title === 'string'
                        ? activeModal.title
                        : undefined
                }
                className={`modal_window_body modal_window_body_${size} modal_window_body_${type}${
                    isSwapping ? ' modal_window_body_swapping' : ''
                }${activeModal?.className ? ` ${activeModal.className}` : ''}`}
            >
                {activeModal?.hideHeader ? (
                    activeModal?.showCloseButton === false ? null : (
                        <IconButton
                            label="Close"
                            className="modal_window_body_floating_close"
                            onClick={requestUserClose}
                        >
                            <CrossIcon />
                        </IconButton>
                    )
                ) : (
                    <div className="modal_window_body_title">
                        {activeModal?.icon ? (
                            <span className="modal_window_body_title_icon">
                                {activeModal.icon}
                            </span>
                        ) : null}

                        <div className="modal_window_body_title_copy">
                            <p className="modal_window_body_title_text">
                                {activeModal?.title ?? ''}
                            </p>
                            {activeModal?.subtitle ? (
                                <p className="modal_window_body_title_subtitle">
                                    {activeModal.subtitle}
                                </p>
                            ) : null}
                        </div>

                        {activeModal?.showCloseButton === false ? null : (
                            <IconButton
                                label="Close"
                                onClick={requestUserClose}
                            >
                                <CrossIcon />
                            </IconButton>
                        )}
                    </div>
                )}

                <div
                    className={`modal_window_body_content${
                        animateHeight
                            ? ' modal_window_body_content_resizing'
                            : ''
                    }`}
                    style={
                        // Pinned only for the swap animation. Otherwise the
                        // content sets the height, with no frame of delay.
                        contentHeight == null || !(isSwapping || animateHeight)
                            ? undefined
                            : { height: `${contentHeight}px` }
                    }
                >
                    <div
                        className="modal_window_body_content_inner"
                        ref={contentRef}
                    >
                        <ModalFooterContext.Provider value={footerSlot}>
                            {activeModal?.content ?? null}
                        </ModalFooterContext.Provider>
                    </div>
                </div>

                <div
                    ref={setFooterSlot}
                    className="modal_window_body_footer_slot"
                />

                {activeModal?.footer ? (
                    <div className="modal_window_body_footer">
                        {activeModal.footer}
                    </div>
                ) : null}
            </div>
        </div>
    );
};

export default ModalWindow;
