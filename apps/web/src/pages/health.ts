import type { APIRoute } from 'astro';
import { getSiteSettings } from '../lib/env.ts';

/**
 * Says that the process is alive and has its settings: without them it fails, like every page.
 * It does not depend on the API.
 */
export const GET: APIRoute = () => {
    getSiteSettings();
    return Response.json({ status: 'ok' });
};
