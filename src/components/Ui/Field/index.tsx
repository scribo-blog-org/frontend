'use client';

import { useEffect, useState } from 'react';

import TickIcon from '../../../assets/svg/tick.svg';
import WarningIcon from '../../../assets/svg/warning-icon.svg';

import './Field.scss';

const MESSAGE_FADE_MS = 300;

type FieldRule = { text: string; met: boolean };

/** What the value has to be: each line turns green once it holds. */
const Rules = ({ rules }: { rules: FieldRule[] }) => (
    <ul className="field_rules">
        {rules.map(({ text, met }) => (
            <li
                key={text}
                className={`field_rule${met ? ' field_rule_met' : ''}`}
            >
                <span
                    className="field_rule_mark"
                    role="img"
                    aria-label={met ? 'Done' : 'Not yet'}
                >
                    <TickIcon />
                </span>
                {text}
            </li>
        ))}
    </ul>
);

/**
 * Label, control, then a hint or a message under it.
 * `aside` sits on the label's line at the right (e.g. "Forgot password?").
 * `success` is a message in green; an error goes before it.
 * `rules` is a checklist in place of the hint.
 *
 * With a hint, the message takes the hint's place: the two cross-fade in one
 * slot, so the field keeps its height. Without one, the message row unfolds
 * under the control.
 */
const Field = ({
    children,
    title,
    error,
    success,
    hint,
    rules,
    aside,
}: any) => {
    const text = error || success || null;
    const tone = error ? 'error' : 'success';

    // Keep the last message while it fades out, so the text does not vanish
    // before the row has collapsed.
    const [shown, setShown] = useState({ text, tone });
    if (text && (text !== shown.text || tone !== shown.tone)) {
        setShown({ text, tone });
    }

    useEffect(() => {
        if (text) {
            return;
        }
        const timer = setTimeout(
            () => setShown({ text: null, tone: 'success' }),
            MESSAGE_FADE_MS,
        );
        return () => clearTimeout(timer);
    }, [text]);

    const isSuccess = shown.tone === 'success';
    const message = (
        <div
            className={`field_error_content${isSuccess ? ' field_error_content_success' : ''}`}
        >
            {isSuccess ? <TickIcon /> : <WarningIcon />}
            <p>{shown.text}</p>
        </div>
    );

    return (
        <div className={`field ${text ? 'show' : ''}`}>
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
                {rules ? <Rules rules={rules} /> : null}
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
