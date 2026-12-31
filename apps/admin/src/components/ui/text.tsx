import { createLink } from '@tanstack/react-router';
import type { LucideIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';

/** Explanation in a secondary tone. */
export function Hint({ children }: { readonly children: ReactNode }) {
    return <p className="text-label text-muted">{children}</p>;
}

/** Title of a part inside a card or a window. */
export function SubTitle({ children }: { readonly children: ReactNode }) {
    return <h3 className="mb-1 font-emphasis">{children}</h3>;
}

/** Value that can be long and has no spaces, such as an email. */
export function Unbroken({ children }: { readonly children: ReactNode }) {
    return <span className="break-all">{children}</span>;
}

function TextAnchor(props: Omit<ComponentProps<'a'>, 'className'>) {
    return (
        <a
            {...props}
            className="text-primary underline decoration-line underline-offset-4 transition-colors hover:decoration-primary"
        />
    );
}

/** Link under the form of an access page. */
export function FormFooter({ children }: { readonly children: ReactNode }) {
    return <p className="text-center text-label">{children}</p>;
}

/** Text written by somebody, with its line breaks. */
export function Quote({ children }: { readonly children: string }) {
    return <p className="whitespace-pre-wrap break-words">{children}</p>;
}

/** Address of email, phone or another site. */
export function ExternalLink({
    href,
    isNewTab = false,
    children
}: {
    readonly href: string;
    /** Keeps the page open, for example while something is being edited. */
    readonly isNewTab?: boolean;
    readonly children: string;
}) {
    return (
        <a
            href={href}
            rel="noreferrer"
            target={isNewTab ? '_blank' : undefined}
            className="break-words text-primary underline"
        >
            {children}
            {isNewTab && <span className="sr-only"> (se abre en otra pestaña)</span>}
        </a>
    );
}

/** Link inside the panel. */
export const TextLink = createLink(TextAnchor);

function CardAnchor({
    icon: Icon,
    children,
    ...props
}: Omit<ComponentProps<'a'>, 'className'> & { readonly icon: LucideIcon }) {
    return (
        <a
            {...props}
            className="flex h-full items-center gap-3 rounded-card border border-line bg-surface p-gap font-emphasis text-label shadow-card transition-colors hover:border-primary"
        >
            <span className="grid size-10 shrink-0 place-items-center rounded-control bg-primary-soft text-primary">
                <Icon aria-hidden size={20} />
            </span>
            {children}
        </a>
    );
}

/** Entrance to a section, as a box with its icon. */
export const CardLink = createLink(CardAnchor);

function FigureAnchor({
    icon: Icon,
    label,
    value,
    ...props
}: Omit<ComponentProps<'a'>, 'className' | 'children'> & {
    readonly icon: LucideIcon;
    readonly label: string;
    /** `undefined` while it loads. */
    readonly value: number | undefined;
}) {
    return (
        <a
            {...props}
            className="flex h-full items-center justify-between gap-3 rounded-card border border-line bg-surface p-card shadow-card transition-colors hover:border-primary"
        >
            <span className="flex flex-col">
                <span className="text-label text-muted">{label}</span>
                <span className="font-strong text-figure tabular-nums leading-tight">
                    {value ?? '…'}
                </span>
            </span>
            <span className="grid size-12 shrink-0 place-items-center rounded-control bg-primary-soft text-primary">
                <Icon aria-hidden size={24} />
            </span>
        </a>
    );
}

/** A number that matters, which opens its list. */
export const FigureLink = createLink(FigureAnchor);
