'use client';

import { forwardRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';

import './IconButton.scss';

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
    /** Accessible name: the button has no visible text. */
    label: string;
    /** md for headers, toolbars and modals; sm inside rows and tables. */
    size?: 'sm' | 'md';
    active?: boolean;
};

/** Round button with a single icon: menus, close, clear, header actions. */
const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
    ({ label, size = 'md', active = false, className = '', ...props }, ref) => (
        <button
            type="button"
            aria-label={label}
            {...props}
            ref={ref}
            className={`icon_button icon_button_${size}${
                active ? ' icon_button_active' : ''
            } app-transition ${className}`.trim()}
        />
    ),
);

IconButton.displayName = 'IconButton';

export default IconButton;
