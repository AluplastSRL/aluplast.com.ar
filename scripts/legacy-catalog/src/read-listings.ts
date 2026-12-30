import { type CrawlOptions, fetchStored } from './crawl.ts';
import { BlockedError } from './http-client.ts';
import { type Listing, loadListings } from './listings.ts';
import type { ErrorRecord } from './schemas.ts';
import { ORIGIN } from './urls.ts';

/**
 * Reads the published listings through the checkpoint. A failure is returned as an
 * error record, except a refused access, which must stop the whole run.
 */
export const readListings = async (
    input: Pick<CrawlOptions, 'client' | 'store' | 'resume' | 'now'>
): Promise<{ readonly listings: readonly Listing[]; readonly errors: readonly ErrorRecord[] }> => {
    try {
        const listings = await loadListings({
            getJson: async ({ url }) => {
                const { page } = await fetchStored({ ...input, url });
                if (page.status !== 200) {
                    throw new Error(`HTTP ${page.status} at ${url}`);
                }
                return JSON.parse(page.body);
            }
        });
        return { listings, errors: [] };
    } catch (error) {
        if (error instanceof BlockedError) {
            throw error;
        }
        const record: ErrorRecord = {
            url: `${ORIGIN}/api-data/manifest.json`,
            stage: 'fetch',
            httpStatus: null,
            message: error instanceof Error ? error.message : String(error),
            attempts: 1,
            at: input.now().toISOString()
        };
        return { listings: [], errors: [record] };
    }
};
