import { parseEnv, webEnvSchema } from '@repo/config';

/** Addresses used by the site. They are read when it runs, so one build serves every environment. */
export function getSiteUrls(): { readonly apiUrl: string; readonly designUrl: string } {
    const defaults = import.meta.env.DEV
        ? { API_URL: 'http://localhost:4324', DESIGN_URL: 'http://localhost:4322' }
        : {};
    const env = parseEnv({ schema: webEnvSchema, source: { ...defaults, ...process.env } });
    return { apiUrl: env.API_URL, designUrl: env.DESIGN_URL };
}
