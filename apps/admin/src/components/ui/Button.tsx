import type { LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';

const VARIANTS = {
    primary: 'bg-primary text-on-primary hover:bg-primary-hover',
    secondary: 'border border-line bg-surface hover:bg-hover',
    danger: 'bg-danger text-on-danger hover:bg-danger-hover',
    ghost: 'hover:bg-hover'
} as const;

const BASE =
    'inline-flex min-h-control shrink-0 items-center justify-center gap-2 rounded-control py-2 font-emphasis text-label transition-colors disabled:opacity-60';

export type ButtonVariant = keyof typeof VARIANTS;

/** Classes of a button, for links that look like one. */
export const buttonClass = ({ variant }: { readonly variant: ButtonVariant }) =>
    `${BASE} px-4 ${VARIANTS[variant]}`;

interface ButtonProps extends Omit<ComponentProps<'button'>, 'className'> {
    readonly variant?: ButtonVariant;
    /** Blocks the button and announces that the action is running. */
    readonly isBusy?: boolean;
}

/** Button of the panel. `danger` is only for actions that take something away. */
export function Button({
    variant = 'primary',
    isBusy = false,
    disabled,
    type = 'button',
    ...props
}: ButtonProps) {
    return (
        <button
            {...props}
            type={type}
            disabled={disabled || isBusy}
            aria-busy={isBusy}
            className={buttonClass({ variant })}
        />
    );
}

/** Button with only an icon. The label is what a screen reader says. */
export function IconButton({
    label,
    icon: Icon,
    ...props
}: Omit<ComponentProps<'button'>, 'className' | 'children'> & {
    readonly label: string;
    readonly icon: LucideIcon;
}) {
    return (
        <button
            {...props}
            type="button"
            aria-label={label}
            className={`${BASE} min-w-control px-2 ${VARIANTS.ghost}`}
        >
            <Icon aria-hidden size={20} />
        </button>
    );
}
