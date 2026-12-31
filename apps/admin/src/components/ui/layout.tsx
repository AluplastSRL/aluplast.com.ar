import type { ReactNode } from 'react';

interface Children {
    readonly children: ReactNode;
}

/** Elements one under the other, with the usual separation. */
export function Stack({ children }: Children) {
    return <div className="flex flex-col gap-gap">{children}</div>;
}

/** Elements side by side that wrap when they do not fit. */
export function Row({ children }: Children) {
    return <div className="flex flex-wrap items-center gap-3">{children}</div>;
}

/** Buttons at the end of a form or a window. */
export function Actions({ children }: Children) {
    return <div className="mt-2 flex flex-wrap justify-end gap-3">{children}</div>;
}

/** Boxes of the same size: one, two or three in each line. */
export function CardGrid({ children }: Children) {
    return <ul className="grid gap-gap sm:grid-cols-2 lg:grid-cols-3">{children}</ul>;
}

/** Search and filters of a list. The first control takes the free space. */
export function FilterBar({ children }: Children) {
    return (
        <search className="flex flex-col gap-gap sm:flex-row sm:flex-wrap sm:*:min-w-44 sm:*:first:flex-1">
            {children}
        </search>
    );
}

/** White box with an optional title. `isNarrow` suits a short form. */
export function Card({
    title,
    isNarrow = false,
    children
}: Children & { readonly title?: string; readonly isNarrow?: boolean }) {
    return (
        <section
            className={`rounded-card border border-line bg-surface p-card ${isNarrow ? 'max-w-form' : ''}`}
        >
            {title !== undefined && <h2 className="mb-gap font-strong text-section">{title}</h2>}
            {children}
        </section>
    );
}
