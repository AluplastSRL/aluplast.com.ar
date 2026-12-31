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
    '23514': { code: 'conflict', message: 'The change breaks a data rule' }
};

/** Translates constraint violations, which are also the protection against races. */
export function fromDatabaseError({ error }: { readonly error: unknown }): ApiError | null {
    const cause = error instanceof Error ? (error.cause ?? error) : null;
    if (typeof cause !== 'object' || cause === null || !('code' in cause)) return null;
    const known = DATABASE_ERRORS[String(cause.code)];
    return known === undefined ? null : new ApiError(known);
}
