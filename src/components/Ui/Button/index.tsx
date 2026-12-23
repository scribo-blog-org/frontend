'use client';

import '../ActionButton/ActionButton.scss';
import '../DangerButton/DangerButton.scss';
import '../PrimaryButton/PrimaryButton.scss';
import Loader from '../Loading';
import {
    buttonClass,
    buttonLoaderSize,
    resolveButtonSize,
} from '../buttonClass';

export type ButtonLook = 'primary' | 'action' | 'danger';

/**
 * Shared base of `PrimaryButton`, `ActionButton` and `DangerButton`: use those.
 * Take this one only for a button that turns from one of them into another
 * (Follow / Following / Unfollow): it stays the same element, so the change of
 * `look` fades instead of jumping.
 */
export default function Button({
    look,
    children,
    onClick,
    type = 'button',
    className = '',
    extra = '',
    size = 'md',
    isLoading = false,
    disabled = false,
    ...props
}: any) {
    const isDisabled = disabled || isLoading;
    const resolvedSize = resolveButtonSize(size);

    return (
        <button
            {...props}
            className={buttonClass(`${look as ButtonLook}_button`, {
                size: resolvedSize,
                isLoading,
                disabled: isDisabled,
                className,
                extra,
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
