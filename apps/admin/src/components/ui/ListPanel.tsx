import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { type Column, DataTable } from './DataTable.tsx';
import { Stack } from './layout.tsx';
import { ErrorMessage, ErrorState, LoadingState } from './messages.tsx';
import { Pagination } from './Pagination.tsx';

interface Page<TRow> {
    readonly items: readonly TRow[];
    readonly total: number;
    readonly page: number;
    readonly pageSize: number;
}

/** Paginated list with its loading, empty and error states. */
export function ListPanel<TRow extends { readonly id: string }>({
    caption,
    query,
    columns,
    emptyText,
    onPage
}: {
    readonly caption: string;
    readonly query: UseQueryResult<Page<TRow>>;
    readonly columns: readonly Column<TRow>[];
    readonly emptyText: ReactNode;
    readonly onPage: (page: number) => void;
}) {
    const { data, error } = query;
    return (
        <Stack>
            {data !== undefined && <ErrorMessage error={error} />}
            <div
                aria-busy={query.isFetching}
                className="overflow-hidden rounded-card border border-line bg-surface shadow-card"
            >
                {query.isPending && <LoadingState />}
                {data === undefined && query.isError && (
                    <ErrorState error={error} onRetry={() => void query.refetch()} />
                )}
                {data?.items.length === 0 && (
                    <div className="px-card py-12 text-center text-muted">{emptyText}</div>
                )}
                {data !== undefined && data.items.length > 0 && (
                    <DataTable caption={caption} columns={columns} rows={data.items} />
                )}
            </div>
            {data !== undefined && (
                <Pagination
                    page={data.page}
                    pageSize={data.pageSize}
                    total={data.total}
                    onChange={onPage}
                />
            )}
        </Stack>
    );
}
