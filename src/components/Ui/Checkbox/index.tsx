'use client';

import type { ReactNode } from 'react';

import TickIcon from '../../../assets/svg/tick.svg';

import './Checkbox.scss';

type CheckboxProps = {
    checked: boolean;
    onChange: (checked: boolean) => void;
    /** Visible text next to the box. Without it, pass `aria-label`. */
    label?: ReactNode;
    disabled?: boolean;
    className?: string;
    'aria-label'?: string;
};

/** The app's checkbox: a rounded box with a tick, native input underneath. */
const Checkbox = ({
    checked,
    onChange,
    label,
    disabled = false,
    className = '',
    'aria-label': ariaLabel,
}: CheckboxProps) => (
    <label
        className={`checkbox${checked ? ' checkbox_checked' : ''}${
            disabled ? ' checkbox_disabled' : ''
        }${label ? '' : ' checkbox_bare'} ${className}`.trim()}
        onClick={(event) => event.stopPropagation()}
    >
        <input
            type="checkbox"
            checked={checked}
            disabled={disabled}
            aria-label={ariaLabel}
            onChange={(event) => onChange(event.target.checked)}
        />
        <span className="checkbox_box" aria-hidden="true">
            <TickIcon />
        </span>
        {label ? <span className="checkbox_label">{label}</span> : null}
    </label>
);

export default Checkbox;
