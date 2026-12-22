'use client';

import './DangerButton.scss';
import Loader from '../Loading';
import {
    buttonClass,
    buttonLoaderSize,
    resolveButtonSize,
} from '../buttonClass';

export default function DangerButton({
    children,
    onClick,
    type = 'button',
    className = '',
    size = 'md',
    isActive = false,
    isLoading = false,
    disabled = false,
}: any) {
    const isDisabled = disabled || isLoading;
    const resolvedSize = resolveButtonSize(size);

    return (
        <button
            className={buttonClass('danger_button', {
                size: resolvedSize,
                isLoading,
                disabled: isDisabled,
                className,
                extra: isActive ? 'danger_button_active' : '',
            })}
            onClick={isDisabled ? undefined : onClick}
            type={type}
            disabled={isDisabled}
            aria-busy={isLoading || undefined}
        >
            <Loader size={buttonLoaderSize(resolvedSize)} />
            {children}
        </button>
    );
}
