import type { AnyColumn, SQL } from 'drizzle-orm';
import { ilike, or } from 'drizzle-orm';
import { notFound } from './errors.ts';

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

/** Returns the first row or answers 404. */
export function firstOr404<TRow>(rows: readonly TRow[]): TRow {
    const [row] = rows;
    if (row === undefined) throw notFound();
    return row;
}
