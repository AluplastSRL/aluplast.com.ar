import type { ApiEnv } from '@repo/config';
import type { Site } from '@repo/schemas';

/** Settings of the API, already validated and with derived values. */
export interface ApiConfig {
    readonly apiUrl: string;
    readonly adminUrl: string;
    readonly siteUrls: Readonly<Record<Site, string>>;
    readonly authSecret: string;
    readonly isProduction: boolean;
    /** Header written by the trusted proxy with the visitor address, if there is one. */
    readonly clientIpHeader: string | null;
    /** Secret of the public sites, which limit their own visitors. */
    readonly siteKey: string | null;
    readonly orderRecipients: readonly string[];
    readonly mediaDirectory: string;
}

/** Builds the settings from the validated environment. */
export function createApiConfig({ env }: { readonly env: ApiEnv }): ApiConfig {
    return {
        apiUrl: new URL(env.API_URL).origin,
        adminUrl: new URL(env.ADMIN_URL).origin,
        siteUrls: {
            institutional: new URL(env.WEB_URL).origin,
            design: new URL(env.DESIGN_URL).origin
        },
        authSecret: env.AUTH_SECRET,
        isProduction: env.NODE_ENV === 'production',
        clientIpHeader: env.CLIENT_IP_HEADER ?? null,
        siteKey: env.SITE_KEY ?? null,
        orderRecipients: env.ORDER_NOTIFICATION_EMAILS,
        mediaDirectory: env.MEDIA_DIRECTORY
    };
}
