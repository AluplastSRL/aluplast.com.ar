import type { ReactNode } from 'react';

const TONES = {
    success: 'bg-success-soft text-success',
    warning: 'bg-warning-soft text-warning',
    info: 'bg-primary-soft text-primary',
    accent: 'bg-accent-soft text-accent',
    neutral: 'bg-neutral-soft text-neutral',
    danger: 'bg-danger-soft text-danger'
} as const;

export type Tone = keyof typeof TONES;

/** State of something. The text always says it: the color only helps. */
export function Badge({ tone, children }: { readonly tone: Tone; readonly children: ReactNode }) {
    return (
        <span
            className={`inline-block whitespace-nowrap rounded-pill px-2.5 py-1 font-emphasis text-note ${TONES[tone]}`}
        >
            {children}
        </span>
    );
}

/** Highlighted message inside a page or a form. */
export function Callout({
    tone,
    role,
    children
}: {
    readonly tone: Tone;
    readonly role?: 'alert' | 'status';
    readonly children: ReactNode;
}) {
    return (
        <p role={role} className={`rounded-control px-3 py-2 text-label ${TONES[tone]}`}>
            {children}
        </p>
    );
}
