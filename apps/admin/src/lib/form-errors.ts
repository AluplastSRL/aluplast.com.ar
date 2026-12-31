import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiRequestError } from './api-error.ts';

/**
 * Puts the errors of the API next to their fields. Answers whether all of them belong to
 * the form, so the rest can be shown as a general error.
 */
export function applyFieldErrors<TValues extends FieldValues>({
    error,
    fields,
    setError
}: {
    readonly error: unknown;
    readonly fields: readonly Path<TValues>[];
    readonly setError: UseFormSetError<TValues>;
}): boolean {
    if (!(error instanceof ApiRequestError) || error.fields.length === 0) return false;
    const known = error.fields.flatMap(({ path }) => fields.find((name) => name === path) ?? []);
    for (const name of known) setError(name, { message: 'Revise este dato.' });
    return known.length === error.fields.length;
}
