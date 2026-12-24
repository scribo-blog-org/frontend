'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import './ModalFooter.scss';

/** The place for the footer in the open modal, outside its scrolling area. */
export const ModalFooterContext = createContext<HTMLElement | null>(null);

type ModalFooterProps = {
    /** A short note or a secondary action on the left. */
    hint?: ReactNode;
    children: ReactNode;
};

/**
 * The buttons of a modal whose content keeps their state. It is written inside
 * `content`, but renders under it, so only the content above scrolls.
 */
const ModalFooter = ({ hint, children }: ModalFooterProps) => {
    const slot = useContext(ModalFooterContext);

    return slot
        ? createPortal(
              <div className="modal_footer">
                  {hint ? (
                      <span className="modal_footer_hint">{hint}</span>
                  ) : null}
                  <div className="modal_footer_actions">{children}</div>
              </div>,
              slot,
          )
        : null;
};

export default ModalFooter;
