import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Card, Stack } from './layout.tsx';
import { ErrorMessage, ErrorState, LoadingState } from './messages.tsx';

/** Rows separated by a line, without columns. */
export function LineList({
    items
}: {
    readonly items: readonly { readonly id: string; readonly content: ReactNode }[];
}) {
    return (
        <ul className="divide-y divide-line">
            {items.map(({ id, content }) => (
                <li key={id} className="py-2">
                    {content}
                </li>
            ))}
        </ul>
    );
}

/** Box with the first rows of a list, the total and a link to see all of them. */
export function ShortList<TRow extends { readonly id: string }>({
    title,
    query,
    emptyText,
    link,
    children
}: {
    readonly title: string;
    readonly query: UseQueryResult<{ readonly items: readonly TRow[]; readonly total: number }>;
    readonly emptyText: string;
    readonly link: ReactNode;
    readonly children: (row: TRow) => ReactNode;
}) {
    const { data, error } = query;
    return (
        <Card title={data === undefined ? title : `${title} (${data.total})`} action={link}>
            {query.isPending && <LoadingState />}
            {data === undefined && query.isError && (
                <ErrorState error={error} onRetry={() => void query.refetch()} />
            )}
            {data !== undefined && (
                <Stack>
                    <ErrorMessage error={error} />
                    {data.items.length === 0 && <p className="text-muted">{emptyText}</p>}
                    <LineList
                        items={data.items.map((row) => ({ id: row.id, content: children(row) }))}
                    />
                </Stack>
            )}
        </Card>
    );
}
