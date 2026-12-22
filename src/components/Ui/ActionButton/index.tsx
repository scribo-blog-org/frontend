'use client';

import './ActionButton.scss';
import Loader from '../Loading';
import {
    buttonClass,
    buttonLoaderSize,
    resolveButtonSize,
} from '../buttonClass';

/** Secondary button; `variant="quiet"` drops the fill and the outline. */
export default function ActionButton({
    children,
    onClick,
    type = 'button',
    className = '',
    size = 'md',
    variant = 'secondary',
    disabled = false,
    isLoading = false,
    'aria-label': ariaLabel,
    'aria-expanded': ariaExpanded,
}: any) {
    const isDisabled = disabled || isLoading;
    const resolvedSize = resolveButtonSize(size);

    return (
        <button
            className={buttonClass('action_button', {
                size: resolvedSize,
                isLoading,
                disabled: isDisabled,
                className,
                extra: variant === 'quiet' ? 'action_button_quiet' : '',
            })}
            onClick={isDisabled ? undefined : onClick}
            type={type}
            disabled={isDisabled}
            aria-label={ariaLabel}
            aria-expanded={ariaExpanded}
            aria-busy={isLoading || undefined}
        >
            <Loader size={buttonLoaderSize(resolvedSize)} />
            {children}
        </button>
    );
}
