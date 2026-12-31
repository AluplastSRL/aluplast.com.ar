import { adminEnvSchema, parseEnv } from '@repo/config';
import { createIsomorphicFn } from '@tanstack/react-start';

/** Name of the meta tag that carries the address of the API to the browser. */
export const API_URL_META = 'api-url';

/**
 * Address of the API. The server reads it from the environment when it runs, so the same
 * build serves every environment; the browser reads it from the page.
 */
export const getApiUrl = createIsomorphicFn()
    .server((): string => {
        const defaults = import.meta.env.DEV ? { API_URL: 'http://localhost:4324' } : {};
        const source = { ...defaults, ...process.env };
        return parseEnv({ schema: adminEnvSchema, source }).API_URL;
    })
    .client((): string => {
        const meta = document.querySelector<HTMLMetaElement>(`meta[name="${API_URL_META}"]`);
        if (meta === null) throw new Error('The page has no API address');
        return meta.content;
    });
