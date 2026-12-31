import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Card, Stack } from './layout.tsx';
import { ErrorMessage, ErrorState, LoadingState } from './messages.tsx';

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
                    <ul className="divide-y divide-line">
                        {data.items.map((row) => (
                            <li key={row.id} className="py-2">
                                {children(row)}
                            </li>
                        ))}
                    </ul>
                </Stack>
            )}
        </Card>
    );
}
