'use client';

import Button from '../Button';

/** Removing or discarding; `isActive` fills it for the confirming step. */
export default function DangerButton({ isActive = false, ...props }: any) {
    return (
        <Button
            {...props}
            look="danger"
            extra={isActive ? 'danger_button_active' : ''}
        />
    );
}
