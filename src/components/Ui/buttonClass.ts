// Class list shared by the text buttons: size step plus loading and
// disabled states, which the `ui-button` mixin styles the same way for all.
export type ButtonSize = 'sm' | 'md';

export const resolveButtonSize = (size: unknown): ButtonSize =>
    size === 'sm' ? 'sm' : 'md';

export const buttonLoaderSize = (size: ButtonSize) => (size === 'sm' ? 12 : 14);

export const buttonClass = (
    base: string,
    {
        size,
        isLoading = false,
        disabled = false,
        className = '',
        extra = '',
    }: {
        size: ButtonSize;
        isLoading?: boolean;
        disabled?: boolean;
        className?: string;
        extra?: string;
    },
) =>
    [
        base,
        `ui_button_${size}`,
        extra,
        isLoading ? 'ui_button_loading' : '',
        disabled && !isLoading ? 'ui_button_disabled' : '',
        className,
    ]
        .filter(Boolean)
        .join(' ');
