import { createLogger } from '@repo/logger';
import type { z } from 'zod';
import { getSiteUrls } from './env.ts';

const TIMEOUT_MS = 5000;
const logger = createLogger({ level: 'info' });

interface SiteRequest<TSchema extends z.ZodType> {
    /** Path inside the site, such as `/projects?pageSize=9`. */
    readonly path: string;
    readonly schema: TSchema;
}

/** What the API said. `missing` and `invalid` come from the address that the visitor asked for. */
export type SiteAnswer<TData> =
    | { readonly status: 'ok'; readonly data: TData }
    | { readonly status: 'missing' | 'invalid' | 'failed' };

/** Asks the API for public content of the institutional site. `failed` is already logged. */
export async function requestSite<TSchema extends z.ZodType>({
    path,
    schema
}: SiteRequest<TSchema>): Promise<SiteAnswer<z.output<TSchema>>> {
    const url = new URL(`/api/v1/sites/institutional${path}`, getSiteUrls().apiUrl);
    // What a visitor searched is not logged.
    const [route] = path.split('?');
    try {
        const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
        if (response.status === 404) return { status: 'missing' };
        if (response.status === 400) return { status: 'invalid' };
        if (!response.ok) {
            logger.error({
                message: 'The API rejected a request',
                context: { path: route, status: response.status }
            });
            return { status: 'failed' };
        }
        return { status: 'ok', data: schema.parse(await response.json()) };
    } catch (error) {
        logger.error({
            message: 'The API did not answer as expected',
            context: { path: route, reason: error instanceof Error ? error.name : 'unknown' }
        });
        return { status: 'failed' };
    }
}

/** Reads content or returns `null`, so a section without data does not take down the page. */
export async function readSite<TSchema extends z.ZodType>(
    request: SiteRequest<TSchema>
): Promise<z.output<TSchema> | null> {
    const answer = await requestSite(request);
    if (answer.status === 'ok') return answer.data;
    if (answer.status !== 'failed') {
        // Nothing here comes from the visitor, so it is a mistake of the site or its settings.
        const [route] = request.path.split('?');
        logger.error({
            message: 'The API does not accept a fixed request',
            context: { path: route, reason: answer.status }
        });
    }
    return null;
}

/** A search engine comes back later instead of saving an incomplete page. */
export function markUnavailable({
    response
}: {
    readonly response: { status?: number; readonly headers: Headers };
}): void {
    response.status = 503;
    response.headers.set('Retry-After', '60');
}
