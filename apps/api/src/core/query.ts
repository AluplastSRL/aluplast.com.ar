import type { AnyColumn, SQL } from 'drizzle-orm';
import { ilike, or, sql } from 'drizzle-orm';
import { ApiError, notFound } from './errors.ts';

/** Offset and limit of a page. */
export function pageWindow({
    page,
    pageSize
}: {
    readonly page: number;
    readonly pageSize: number;
}): { readonly limit: number; readonly offset: number } {
    return { limit: pageSize, offset: (page - 1) * pageSize };
}

/** Case-insensitive search of a text inside any of the columns. */
export function containsText({
    columns,
    text
}: {
    readonly columns: readonly AnyColumn[];
    readonly text: string | undefined;
}): SQL | undefined {
    if (text === undefined) return undefined;
    const pattern = `%${text.replace(/[\\%_]/g, '\\$&')}%`;
    return or(...columns.map((column) => ilike(column, pattern)));
}

const MAX_POSITION = 100_000;

/** Position after the last row, so what is new goes at the end of its list. */
export function lastPosition({
    column,
    where
}: {
    readonly column: AnyColumn;
    readonly where?: SQL;
}): SQL {
    const condition = where === undefined ? sql`` : sql` where ${where}`;
    return sql`(select least(coalesce(max(${column}) + 1, 0), ${MAX_POSITION}) from ${column.table}${condition})`;
}

/** Somebody can add or delete one while another person sorts the list. */
export function assertSameIds({
    found,
    ids
}: {
    readonly found: readonly { readonly id: string }[];
    readonly ids: readonly string[];
}): void {
    if (found.length === ids.length && found.every(({ id }) => ids.includes(id))) return;
    throw new ApiError({ code: 'conflict', message: 'The list is out of date' });
}

/** Returns the first row or answers 404. */
export function firstOr404<TRow>(rows: readonly TRow[]): TRow {
    const [row] = rows;
    if (row === undefined) throw notFound();
    return row;
}
