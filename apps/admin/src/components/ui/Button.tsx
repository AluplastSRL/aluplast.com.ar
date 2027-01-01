import type { LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';

const VARIANTS = {
    primary: 'bg-primary text-on-primary shadow-card hover:bg-primary-hover',
    secondary: 'border border-line bg-surface hover:bg-hover',
    /** Something that takes away, next to other actions. The window that asks uses `danger`. */
    quietDanger: 'border border-line bg-surface text-danger hover:bg-danger-soft',
    danger: 'bg-danger text-on-danger hover:bg-danger-hover',
    ghost: 'hover:bg-hover'
} as const;

const BASE =
    'inline-flex min-h-control shrink-0 items-center justify-center gap-2 rounded-control py-2 font-emphasis text-label transition-colors disabled:opacity-60';

type ButtonVariant = keyof typeof VARIANTS;

const buttonClass = ({ variant }: { readonly variant: ButtonVariant }) =>
    `${BASE} px-4 ${VARIANTS[variant]}`;

interface ButtonProps extends Omit<ComponentProps<'button'>, 'className'> {
    readonly variant?: ButtonVariant;
    readonly icon?: LucideIcon;
    /** Blocks the button and announces that the action is running. */
    readonly isBusy?: boolean;
}

/** Button of the panel. `danger` is only for actions that take something away. */
export function Button({
    variant = 'primary',
    icon: Icon,
    isBusy = false,
    disabled,
    children,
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
        >
            {Icon !== undefined && <Icon aria-hidden size={18} />}
            {children}
        </button>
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
