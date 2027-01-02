import { parseEnv, webEnvSchema } from '@repo/config';

/** Settings of the site. They are read when it runs, so one build serves every environment. */
export function getSiteSettings(): {
    readonly apiUrl: string;
    readonly designUrl: string;
    readonly webUrl: string;
    /** Whether search engines can show this copy of the site. */
    readonly isIndexable: boolean;
    readonly apiCacheSeconds: number;
} {
    const defaults = import.meta.env.DEV
        ? {
              API_URL: 'http://localhost:4324',
              DESIGN_URL: 'http://localhost:4322',
              WEB_URL: 'http://localhost:4321',
              API_CACHE_SECONDS: '0'
          }
        : {};
    const env = parseEnv({ schema: webEnvSchema, source: { ...defaults, ...process.env } });
    return {
        apiUrl: env.API_URL,
        designUrl: env.DESIGN_URL,
        webUrl: env.WEB_URL,
        isIndexable: env.ALLOW_INDEXING,
        apiCacheSeconds: env.API_CACHE_SECONDS
    };
}
