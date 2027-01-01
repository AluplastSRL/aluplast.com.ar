/** Whether the visitor's browser understands gzip. */
const acceptsGzip = (request: Request): boolean =>
    /\bgzip\b(?!\s*;\s*q=0(?:\.0*)?\s*(?:,|$))/i.test(request.headers.get('accept-encoding') ?? '');

/** Compresses the text of a page. A proxy in front of the site leaves it as it is. */
export function compressPage({
    request,
    response
}: {
    readonly request: Request;
    readonly response: Response;
}): Response {
    const isText = /^(?:text\/|application\/xml)/.test(response.headers.get('content-type') ?? '');
    if (!isText || response.body === null || response.headers.has('content-encoding')) {
        return response;
    }
    const headers = new Headers(response.headers);
    headers.append('vary', 'Accept-Encoding');
    const { status, statusText } = response;
    if (!acceptsGzip(request)) return new Response(response.body, { status, statusText, headers });
    headers.set('content-encoding', 'gzip');
    headers.delete('content-length');
    const body = response.body.pipeThrough(new CompressionStream('gzip'));
    return new Response(body, { status, statusText, headers });
}
