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
        <search className="flex flex-col gap-gap sm:flex-row sm:flex-wrap sm:*:min-w-44 sm:*:first:min-w-64 sm:*:first:flex-1">
            {children}
        </search>
    );
}

/** Main content with a side column, which goes below in small screens. */
export function SplitLayout({ children, aside }: Children & { readonly aside: ReactNode }) {
    return (
        <div className="grid items-start gap-gap lg:grid-cols-[2fr_1fr]">
            <div className="flex min-w-0 flex-col gap-gap">{children}</div>
            <aside className="flex min-w-0 flex-col gap-gap">{aside}</aside>
        </div>
    );
}

/** White box with an optional title. `isNarrow` suits a short form. */
export function Card({
    title,
    action,
    isNarrow = false,
    children
}: Children & {
    readonly title?: string;
    readonly action?: ReactNode;
    readonly isNarrow?: boolean;
}) {
    return (
        <section
            className={`rounded-card border border-line bg-surface p-card ${isNarrow ? 'max-w-form' : ''}`}
        >
            {title !== undefined && (
                <div className="mb-gap flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-strong text-section">{title}</h2>
                    {action}
                </div>
            )}
            {children}
        </section>
    );
}

/**
 * Form of a page or a window. A window can be opened from inside another form, and its
 * submission must not reach the one behind.
 */
export function Form({
    isDisabled = false,
    onSubmit,
    children
}: Children & {
    /** Shows the data without letting anybody change it. */
    readonly isDisabled?: boolean;
    readonly onSubmit: () => void;
}) {
    return (
        <form
            noValidate
            onSubmit={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onSubmit();
            }}
        >
            <fieldset disabled={isDisabled} className="min-w-0">
                {children}
            </fieldset>
        </form>
    );
}
