import type { PageStore, StoredPage } from '../src/store.ts';

/** Checkpoint store kept in memory. */
export const memoryStore = (): PageStore & { readonly pages: Map<string, StoredPage> } => {
    const pages = new Map<string, StoredPage>();
    return {
        pages,
        load: async ({ url }) => pages.get(url) ?? null,
        save: async ({ page }) => {
            pages.set(page.url, page);
        }
    };
};

/** Local fetch double that serves a fixed set of URLs and counts calls. */
export const fakeFetch = (
    routes: Readonly<Record<string, () => Response>>
): { readonly fetchFn: typeof fetch; readonly calls: string[] } => {
    const calls: string[] = [];
    return {
        calls,
        fetchFn: async (request) => {
            const url = String(request);
            calls.push(url);
            return routes[url]?.() ?? new Response('not found', { status: 404 });
        }
    };
};
