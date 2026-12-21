'use client';

import './PrimaryButton.scss';
import Loader from '../Loading';
import {
    buttonClass,
    buttonLoaderSize,
    resolveButtonSize,
} from '../buttonClass';

export default function PrimaryButton({
    children,
    onClick,
    type = 'button',
    className = '',
    size = 'md',
    isLoading = false,
    disabled = false,
    id,
    onMouseDown,
    onTouchStart,
    onTouchEnd,
    'aria-label': ariaLabel,
}: any) {
    const isDisabled = disabled || isLoading;
    const resolvedSize = resolveButtonSize(size);

    return (
        <button
            id={id}
            className={buttonClass('primary_button', {
                size: resolvedSize,
                isLoading,
                disabled: isDisabled,
                className,
            })}
            onClick={isDisabled ? undefined : onClick}
            onMouseDown={onMouseDown}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
            type={type}
            disabled={isDisabled}
            aria-label={ariaLabel}
            aria-busy={isLoading || undefined}
        >
            <Loader size={buttonLoaderSize(resolvedSize)} />
            {children}
        </button>
    );
}
