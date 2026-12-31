import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiRequestError } from './api-error.ts';
import { translateMessage } from './form-messages.ts';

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
    const known = error.fields.flatMap(({ path, message }) => {
        const name = fields.find((field) => field === path);
        return name === undefined ? [] : [{ name, message: translateMessage(message) }];
    });
    for (const { name, message } of known) setError(name, { message });
    return known.length === error.fields.length;
}

/** First message inside the errors of a control made of several. */
export function firstMessage(error: unknown): string | undefined {
    if (typeof error !== 'object' || error === null) return undefined;
    if ('message' in error && typeof error.message === 'string') return error.message;
    for (const value of Object.values(error)) {
        const message = firstMessage(value);
        if (message !== undefined) return message;
    }
    return undefined;
}

/**
 * Message of one place inside the errors of a list. The `get` of React Hook Form cannot be
 * used for this: it finds nothing when it starts from an array.
 */
export function messageAt({
    errors,
    path,
    isDeep = false
}: {
    readonly errors: unknown;
    readonly path: readonly (string | number)[];
    /** Also looks inside, for a control that holds several values. */
    readonly isDeep?: boolean;
}): string | undefined {
    let place = errors;
    for (const step of path) {
        if (typeof place !== 'object' || place === null) return undefined;
        place = Reflect.get(place, step);
    }
    if (isDeep) return firstMessage(place);
    if (typeof place !== 'object' || place === null || !('message' in place)) return undefined;
    return typeof place.message === 'string' ? place.message : undefined;
}
