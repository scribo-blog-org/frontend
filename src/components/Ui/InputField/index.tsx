'use client';

import { forwardRef } from 'react';

import './InputField.scss';

import ConfirmedIcon from '../../../assets/svg/confirmed-icon.svg';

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
            ...props
        }: any,
        ref: any,
    ) => {
        const isBlocked = blocked || disabled;
        const InputComponent = isMultiline ? 'textarea' : 'input';

        return (
            <div
                className={`input_field_wrapper${
                    isBlocked ? ' input_field_wrapper_blocked' : ''
                }${icon ? ' input_field_wrapper_with_icon' : ''}`}
            >
                {icon ? (
                    <span className="input_field_icon" aria-hidden="true">
                        {icon}
                    </span>
                ) : null}
                <InputComponent
                    ref={ref}
                    className={`input_field ${error ? 'incorrect_field' : ''} app-transition ${className ?? ''} ${confirmed ? 'confirmed' : ''}${isBlocked ? ' input_field_blocked' : ''}`}
                    type={type}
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
                    {...props}
                />

                {confirmed && (
                    <ConfirmedIcon className="input_confirmed_icon app-transition" />
                )}
            </div>
        );
    },
);

InputField.displayName = 'InputField';

export default InputField;
