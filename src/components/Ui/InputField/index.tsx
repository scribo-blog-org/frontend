'use client';

import { forwardRef, useState } from 'react';

import './InputField.scss';

import TickIcon from '../../../assets/svg/tick.svg';
import EyeIcon from '../../../assets/svg/eye.svg';
import EyeSlashIcon from '../../../assets/svg/eye-slash.svg';

/**
 * Text input or textarea.
 * - `icon`: decorative icon on the left.
 * - `end`: content on the right inside the field (a button, a unit).
 * - `type="password"` adds the show/hide button on the right by itself.
 */
const InputField = forwardRef(
    (
        {
            className,
            onChange,
            onFocus,
            onMouseDown,
            onKeyDown,
            error,
            type,
            value,
            placeholder,
            required = false,
            confirmed = false,
            blocked = false,
            disabled = false,
            isMultiline = false,
            multilineRows = 1,
            length = 120,
            icon = null,
            end = null,
            wrapperClassName = '',
            ...props
        }: any,
        ref: any,
    ) => {
        const [revealed, setRevealed] = useState(false);
        const isBlocked = blocked || disabled;
        const InputComponent = isMultiline ? 'textarea' : 'input';
        const isPassword = type === 'password' && !isMultiline;
        // A read-only mask (e.g. the "********" preview) has nothing to reveal.
        const canReveal = isPassword && !props.readOnly && !confirmed;

        const endContent =
            end ??
            (canReveal ? (
                <button
                    type="button"
                    className="input_field_reveal"
                    aria-label={revealed ? 'Hide password' : 'Show password'}
                    aria-pressed={revealed}
                    disabled={isBlocked}
                    // Keep the caret in the field while toggling.
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setRevealed((shown) => !shown)}
                >
                    {/* Both icons stay mounted and cross-fade in one cell. */}
                    <EyeIcon
                        className={`input_field_reveal_icon${revealed ? '' : ' input_field_reveal_icon_shown'}`}
                    />
                    <EyeSlashIcon
                        className={`input_field_reveal_icon${revealed ? ' input_field_reveal_icon_shown' : ''}`}
                    />
                </button>
            ) : null);

        return (
            <div
                className={`input_field_wrapper${
                    isBlocked ? ' input_field_wrapper_blocked' : ''
                }${icon ? ' input_field_wrapper_with_icon' : ''}${
                    endContent || confirmed
                        ? ' input_field_wrapper_with_end'
                        : ''
                }${wrapperClassName ? ` ${wrapperClassName}` : ''}`}
            >
                {icon ? (
                    <span className="input_field_icon" aria-hidden="true">
                        {icon}
                    </span>
                ) : null}
                <InputComponent
                    ref={ref}
                    className={`input_field ${error ? 'incorrect_field' : ''} app-transition ${className ?? ''} ${confirmed ? 'confirmed' : ''}${isBlocked ? ' input_field_blocked' : ''}`}
                    type={canReveal && revealed ? 'text' : type}
                    onChange={onChange}
                    onFocus={onFocus}
                    onMouseDown={onMouseDown}
                    onKeyDown={onKeyDown}
                    required={required}
                    placeholder={placeholder}
                    rows={multilineRows}
                    wrap="hard"
                    maxLength={length}
                    value={value}
                    readOnly={confirmed && !isBlocked}
                    disabled={isBlocked}
                    aria-disabled={isBlocked}
                    aria-invalid={error ? true : undefined}
                    {...props}
                />

                {endContent ? (
                    <span className="input_field_end">{endContent}</span>
                ) : null}

                {confirmed && !endContent && (
                    <TickIcon
                        className="input_confirmed_icon"
                        aria-hidden="true"
                    />
                )}
            </div>
        );
    },
);

InputField.displayName = 'InputField';

export default InputField;
