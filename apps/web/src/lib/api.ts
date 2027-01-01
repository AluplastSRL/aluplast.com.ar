import { createLogger } from '@repo/logger';
import type { z } from 'zod';
import { getSiteUrls } from './env.ts';

const TIMEOUT_MS = 5000;
const logger = createLogger({ level: 'info' });

/**
 * Reads public content of the institutional site. A failure is logged and returns `null`, so
 * a section without data does not take down the whole page.
 */
export async function readSite<TSchema extends z.ZodType>({
    path,
    schema
}: {
    /** Path inside the site, such as `/projects?pageSize=9`. */
    readonly path: string;
    readonly schema: TSchema;
}): Promise<z.output<TSchema> | null> {
    const url = new URL(`/api/v1/sites/institutional${path}`, getSiteUrls().apiUrl);
    try {
        const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
        if (!response.ok) {
            logger.error({
                message: 'The API rejected a request',
                context: { path, status: response.status }
            });
            return null;
        }
        return schema.parse(await response.json());
    } catch (error) {
        logger.error({
            message: 'The API did not answer as expected',
            context: { path, reason: error instanceof Error ? error.name : 'unknown' }
        });
        return null;
    }
}
