'use client';

import { useEffect, useState } from 'react';

import WarningIcon from '../../../assets/svg/warning-icon.svg';

import './Field.scss';

const ERROR_FADE_MS = 300;

/**
 * Label, control, then a hint or an error under it.
 * `aside` sits on the label's line at the right (e.g. "Forgot password?").
 *
 * With a hint, the error takes the hint's place: the two cross-fade in one
 * slot, so the field keeps its height. Without one, the error row unfolds
 * under the control.
 */
const Field = ({ children, title, error, hint, aside }: any) => {
    // Keep the last message while it fades out, so the text does not vanish
    // before the row has collapsed.
    const [shownError, setShownError] = useState(error);
    if (error && error !== shownError) {
        setShownError(error);
    }

    useEffect(() => {
        if (error) {
            return;
        }
        const timer = setTimeout(() => setShownError(null), ERROR_FADE_MS);
        return () => clearTimeout(timer);
    }, [error]);

    const message = (
        <div className="field_error_content">
            <WarningIcon />
            <p>{error || shownError}</p>
        </div>
    );

    return (
        <div className={`field ${error ? 'show' : ''}`}>
            <div className="field_content">
                {title || aside ? (
                    <div className="field_content_head">
                        {title && (
                            <p className="field_content_label">{title}</p>
                        )}
                        {aside}
                    </div>
                ) : null}
                {children}
                {hint ? (
                    <div className="field_note">
                        <p className="field_content_hint">{hint}</p>
                        {message}
                    </div>
                ) : null}
            </div>
            {hint ? null : <div className="field_error">{message}</div>}
        </div>
    );
};

export default Field;
