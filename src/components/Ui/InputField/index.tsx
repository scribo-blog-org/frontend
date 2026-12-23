'use client';

import { forwardRef, useState } from 'react';

import './InputField.scss';

import TickIcon from '../../../assets/svg/tick.svg';
import EyeIcon from '../../../assets/svg/eye.svg';
import EyeSlashIcon from '../../../assets/svg/eye-slash.svg';
import CrossIcon from '../../../assets/svg/cross-icon.svg';

/**
 * Text input or textarea.
 * - `icon`: decorative icon on the left.
 * - `end`: content on the right inside the field (a button, a unit).
 * - `onClear`: adds the clear button on the right while there is a value; the
 *   field keeps the focus. Takes the place of `end`.
 * - `rounded`: pill shape, for a search that stands on its own in a bar.
 * - `success`: the value passes its check: green border and a tick.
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
            success = false,
            rounded = false,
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
            onClear,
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

        const canClear = Boolean(value) && !isBlocked && !confirmed;
        const isSuccess = Boolean(success) && !error && !isBlocked;

        // Stays mounted while the field is empty, so it can fade both ways.
        const clearButton = onClear ? (
            <button
                type="button"
                className={`input_field_clear${canClear ? ' input_field_clear_shown' : ''}`}
                aria-label="Clear"
                aria-hidden={!canClear}
                tabIndex={canClear ? undefined : -1}
                // Keep the caret in the field while clearing.
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                    onClear();
                    e.currentTarget
                        .closest('.input_field_wrapper')
                        ?.querySelector<HTMLElement>('.input_field')
                        ?.focus();
                }}
            >
                <span className="input_field_clear_mark">
                    <CrossIcon />
                </span>
            </button>
        ) : null;

        const endContent =
            clearButton ??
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

        // The clear button takes room only while it shows, or an empty field
        // would cut its placeholder short for nothing.
        const hasEnd = onClear ? canClear : Boolean(endContent) || confirmed;

        return (
            <div
                className={`input_field_wrapper${
                    isBlocked ? ' input_field_wrapper_blocked' : ''
                }${icon ? ' input_field_wrapper_with_icon' : ''}${
                    hasEnd ? ' input_field_wrapper_with_end' : ''
                }${rounded ? ' input_field_wrapper_rounded' : ''}${
                    isSuccess ? ' input_field_wrapper_success' : ''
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

                {/* Always there, so the tick can fade both ways. */}
                {confirmed ? null : (
                    <TickIcon
                        className="input_field_success_icon"
                        aria-hidden="true"
                    />
                )}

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
