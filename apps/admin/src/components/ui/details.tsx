import type { ReactNode } from 'react';

/** Names and values of something. Values that are `null` are left out. */
export function DetailList({
    items
}: {
    readonly items: readonly { readonly label: string; readonly value: ReactNode }[];
}) {
    return (
        <dl className="flex flex-col gap-3">
            {items
                .filter(({ value }) => value !== null)
                .map(({ label, value }) => (
                    <div key={label}>
                        <dt className="text-label text-muted">{label}</dt>
                        <dd className="break-words">{value}</dd>
                    </div>
                ))}
        </dl>
    );
}

/** What happened, from first to last. */
export function Timeline({
    items
}: {
    readonly items: readonly {
        readonly id: string;
        readonly title: string;
        readonly date: string;
        readonly content: ReactNode;
    }[];
}) {
    return (
        <ol className="flex flex-col gap-gap border-line border-l-2 pl-gap">
            {items.map(({ id, title, date, content }) => (
                <li key={id}>
                    <p className="font-emphasis">{title}</p>
                    <p className="text-label text-muted">{date}</p>
                    {content}
                </li>
            ))}
        </ol>
    );
}

/** Sum at the end of a list. */
export function Total({
    label,
    values,
    hint
}: {
    readonly label: string;
    readonly values: readonly string[];
    readonly hint?: string;
}) {
    return (
        <div className="mt-gap flex flex-col items-end gap-1 border-line border-t pt-gap text-right">
            <p className="text-label text-muted">{label}</p>
            {values.map((value) => (
                <p key={value} className="font-strong text-section tabular-nums">
                    {value}
                </p>
            ))}
            {hint !== undefined && <p className="text-label text-muted">{hint}</p>}
        </div>
    );
}
