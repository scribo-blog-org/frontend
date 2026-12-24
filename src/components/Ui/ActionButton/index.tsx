'use client';

import Button from '../Button';

/** Secondary button; `variant="quiet"` drops the fill and the outline. */
export default function ActionButton({ variant = 'secondary', ...props }: any) {
    return (
        <Button
            {...props}
            look="action"
            extra={variant === 'quiet' ? 'action_button_quiet' : ''}
        />
    );
}
