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
    return <a {...props} className="text-primary underline" />;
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
            className="flex items-center gap-3 rounded-card border border-line bg-surface p-card font-emphasis hover:border-primary"
        >
            <Icon aria-hidden size={20} className="text-primary" />
            {children}
        </a>
    );
}

/** Entrance to a section, as a box with its icon. */
export const CardLink = createLink(CardAnchor);
