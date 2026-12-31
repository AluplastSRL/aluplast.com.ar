import type { ErrorCode, ErrorResponse } from '@repo/schemas';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

const STATUS_BY_CODE: Readonly<Record<ErrorCode, ContentfulStatusCode>> = {
    validation_failed: 400,
    unauthenticated: 401,
    forbidden: 403,
    not_found: 404,
    conflict: 409,
    payload_too_large: 413,
    rate_limited: 429,
    unavailable: 503,
    internal: 500
};

type ErrorFields = NonNullable<ErrorResponse['error']['fields']>;

/** Expected failure that the client can understand. Never put received values in it. */
export class ApiError extends Error {
    readonly code: ErrorCode;
    readonly status: ContentfulStatusCode;
    readonly fields: ErrorFields | undefined;

    constructor({
        code,
        message,
        fields
    }: {
        readonly code: ErrorCode;
        readonly message: string;
        readonly fields?: ErrorFields;
    }) {
        super(message);
        this.name = 'ApiError';
        this.code = code;
        this.status = STATUS_BY_CODE[code];
        this.fields = fields;
    }

    /** Response body with the shape of `errorResponseSchema`. */
    toResponse(): ErrorResponse {
        return {
            error: {
                code: this.code,
                message: this.message,
                ...(this.fields === undefined ? {} : { fields: this.fields })
            }
        };
    }
}

/** Converts validation issues into fields, without the rejected values. */
export function validationError({
    issues
}: {
    readonly issues: readonly {
        readonly path: readonly PropertyKey[];
        readonly message: string;
    }[];
}): ApiError {
    return new ApiError({
        code: 'validation_failed',
        message: 'The request is not valid',
        fields: issues.map((issue) => ({
            path: issue.path.map(String).join('.'),
            message: issue.message
        }))
    });
}

/** Rejects one field with the same shape as a validation error. */
export function invalidField({
    path,
    message
}: {
    readonly path: string;
    readonly message: string;
}): ApiError {
    return validationError({ issues: [{ path: [path], message }] });
}

/** Error for an entity that does not exist or that the client cannot see. */
export function notFound(): ApiError {
    return new ApiError({ code: 'not_found', message: 'Not found' });
}

const DATABASE_ERRORS: Readonly<Record<string, { code: ErrorCode; message: string }>> = {
    '23505': { code: 'conflict', message: 'A record with the same unique value already exists' },
    '23503': {
        code: 'conflict',
        message: 'The record is in use or refers to one that does not exist'
    },
    '23514': { code: 'conflict', message: 'The change breaks a data rule' },
    '40P01': { code: 'conflict', message: 'Another change was in progress. Try again' },
    '22008': { code: 'validation_failed', message: 'A date is out of range' },
    '22021': { code: 'validation_failed', message: 'A text has characters that are not valid' },
    '22P05': { code: 'validation_failed', message: 'A text has characters that are not valid' }
};

/** Error reported by the database, also when the query builder wraps it. */
function databaseCode({ error }: { readonly error: unknown }): string | null {
    const cause = error instanceof Error ? (error.cause ?? error) : null;
    return typeof cause === 'object' && cause !== null && 'code' in cause
        ? String(cause.code)
        : null;
}

/**
 * What can be logged of an unexpected error. Messages are left out because the ones of
 * the database include the values of the query, which can be personal data.
 */
export function describeError({ error }: { readonly error: unknown }) {
    const stack = error instanceof Error ? (error.stack ?? '') : '';
    const frames = stack.split('\n').filter((line) => /^\s+at /.test(line));
    return {
        error: error instanceof Error ? error.name : 'unknown',
        code: databaseCode({ error }),
        at: frames.slice(0, 8).map((line) => line.trim())
    };
}

/** Translates constraint violations, which are also the protection against races. */
export function fromDatabaseError({ error }: { readonly error: unknown }): ApiError | null {
    const known = DATABASE_ERRORS[databaseCode({ error }) ?? ''];
    return known === undefined ? null : new ApiError(known);
}
