import { Trash2 } from 'lucide-react';
import { type ReactNode, useId } from 'react';
import { IconButton } from './Button.tsx';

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

/** Figures side by side, at the start of a page. */
export function FigureGrid({ children }: Children) {
    return <ul className="grid gap-gap sm:grid-cols-2 xl:grid-cols-4">{children}</ul>;
}

/** Two boxes side by side when they fit. */
export function Halves({ children }: Children) {
    return <div className="grid items-start gap-gap xl:grid-cols-2">{children}</div>;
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
            <aside className="flex min-w-0 flex-col gap-gap lg:sticky lg:top-6">{aside}</aside>
        </div>
    );
}

/** Controls that belong together: side by side when they fit. */
export function FieldRow({ children }: Children) {
    return (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:*:min-w-0 sm:*:flex-1">
            {children}
        </div>
    );
}

/** Short options in columns, such as the colors of a product. */
export function ChoiceGrid({ children }: Children) {
    return <div className="grid gap-3 sm:grid-cols-2">{children}</div>;
}

/** One element of a list that is edited in the page, with the button that takes it out. */
export function RemovableBox({
    label,
    onRemove,
    children
}: Children & { readonly label: string; readonly onRemove: () => void }) {
    return (
        // biome-ignore lint/a11y/useSemanticElements: a fieldset would also disable its content
        <div
            role="group"
            aria-label={label}
            className="flex flex-col gap-3 rounded-control border border-line p-3"
        >
            <div className="flex items-center justify-between gap-2">
                <p className="font-emphasis text-label">{label}</p>
                <IconButton label={`Quitar: ${label}`} icon={Trash2} onClick={onRemove} />
            </div>
            {children}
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
    const id = useId();
    return (
        <section
            aria-labelledby={title === undefined ? undefined : id}
            className={`rounded-card border border-line bg-surface p-gap shadow-card sm:p-card ${isNarrow ? 'max-w-form' : ''}`}
        >
            {title !== undefined && (
                <div className="mb-gap flex flex-wrap items-center justify-between gap-2">
                    <h2 id={id} className="font-strong text-section">
                        {title}
                    </h2>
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
