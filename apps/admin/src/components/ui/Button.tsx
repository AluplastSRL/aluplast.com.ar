import type { ComponentProps } from 'react';

const VARIANTS = {
    primary: 'bg-brand text-white hover:bg-brand-dark',
    secondary: 'border border-line bg-white hover:bg-canvas',
    danger: 'bg-danger text-white hover:bg-danger-dark',
    ghost: 'hover:bg-black/5'
} as const;

interface ButtonProps extends ComponentProps<'button'> {
    readonly variant?: keyof typeof VARIANTS;
    /** Blocks the button and announces that the action is running. */
    readonly isBusy?: boolean;
}

/** Button of the panel. `danger` is only for actions that take something away. */
export function Button({
    variant = 'primary',
    isBusy = false,
    disabled,
    className = '',
    type = 'button',
    children,
    ...props
}: ButtonProps) {
    return (
        <button
            {...props}
            type={type}
            disabled={disabled || isBusy}
            aria-busy={isBusy}
            className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 py-2 font-medium text-sm transition-colors disabled:opacity-60 ${VARIANTS[variant]} ${className}`}
        >
            {children}
        </button>
    );
}
