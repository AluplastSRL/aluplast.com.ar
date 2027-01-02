const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null;

/** First input that the API rejected, such as `customer.phone`, or `null`. */
export function readRejectedPath({ body }: { readonly body: unknown }): string | null {
    const error = isRecord(body) && isRecord(body.error) ? body.error : {};
    const [first]: unknown[] = Array.isArray(error.fields) ? error.fields : [];
    return isRecord(first) && typeof first.path === 'string' && first.path !== ''
        ? first.path
        : null;
}
