import type { ReactNode } from 'react';

export interface Column<TRow> {
    readonly header: string;
    readonly cell: (row: TRow) => ReactNode;
    /**
     * `title` identifies the row, `actions` needs no visible title and `number` lines up
     * at the right.
     */
    readonly kind?: 'title' | 'actions' | 'number';
}

/** List of rows: a table in wide screens and cards in a phone. */
export function DataTable<TRow extends { readonly id: string }>({
    caption,
    columns,
    rows
}: {
    readonly caption: string;
    readonly columns: readonly Column<TRow>[];
    readonly rows: readonly TRow[];
}) {
    return (
        <table className="block w-full text-left text-label md:table">
            <caption className="sr-only">{caption}</caption>
            <thead className="sr-only md:not-sr-only md:table-header-group">
                <tr className="border-line border-b bg-canvas text-muted text-note">
                    {columns.map(({ header, kind }) => (
                        <th
                            key={header}
                            scope="col"
                            className={`px-4 py-3 font-emphasis ${kind === 'number' ? 'text-right' : ''}`}
                        >
                            <span className={kind === 'actions' ? 'sr-only' : ''}>{header}</span>
                        </th>
                    ))}
                </tr>
            </thead>
            <tbody className="block md:table-row-group">
                {rows.map((row) => (
                    <tr
                        key={row.id}
                        className="relative block border-line border-b p-4 transition-colors last:border-b-0 hover:bg-canvas md:table-row md:p-0"
                    >
                        {columns.map(({ header, cell, kind }) => (
                            <td
                                key={header}
                                className={`block py-0.5 md:table-cell md:px-4 md:py-2.5 md:align-middle ${kind === 'actions' ? 'absolute top-2 right-2 md:static md:text-right' : ''} ${kind === 'number' ? 'tabular-nums md:text-right' : ''} ${kind === 'title' ? 'pr-12 font-emphasis md:pr-4' : ''}`}
                            >
                                {(kind === undefined || kind === 'number') && (
                                    <span className="text-muted md:hidden">{header}: </span>
                                )}
                                {cell(row)}
                            </td>
                        ))}
                    </tr>
                ))}
            </tbody>
        </table>
    );
}
