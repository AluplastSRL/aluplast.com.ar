import { z } from 'zod';

const webOrigin = z.url({ protocol: /^https?$/ });

/** Environment of the panel server. The browser receives this address. */
export const adminEnvSchema = z.object({ API_URL: webOrigin });

/** Environment of the institutional site. Its pages link to the Design site. */
export const webEnvSchema = z.object({ API_URL: webOrigin, DESIGN_URL: webOrigin });

/** Environment of the HTTP API. */
export const apiEnvSchema = z.object({
    HOST: z.string().min(1).default('127.0.0.1'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4324),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
    /** Without a value it behaves as production, which is the strict mode. */
    NODE_ENV: z.enum(['development', 'test', 'production']).default('production'),
    /** Signs sessions and preview links. Changing it closes every session. */
    AUTH_SECRET: z.string().min(32),
    /** Public addresses. They define cookies, links and the allowed origins. */
    API_URL: webOrigin,
    ADMIN_URL: webOrigin,
    WEB_URL: webOrigin,
    DESIGN_URL: webOrigin,
    /** Header where the trusted proxy writes the visitor address. Never guess it. */
    CLIENT_IP_HEADER: z
        .string()
        .regex(/^[a-z0-9-]+$/)
        .optional(),
    /** Comma-separated addresses that receive the notice of each order. */
    ORDER_NOTIFICATION_EMAILS: z
        .string()
        .default('')
        .transform((value) =>
            value
                .split(',')
                .map((email) => email.trim())
                .filter((email) => email !== '')
        )
        .pipe(z.array(z.email())),
    /** Folder of the uploaded files while there is no external storage. */
    MEDIA_DIRECTORY: z.string().min(1).default('.media')
});

/** Public media settings consumed by the Astro sites. */
export const mediaEnvSchema = z
    .object({
        MEDIA_MODE: z.enum(['local', 'cloudinary']).default('local'),
        CLOUDINARY_CLOUD_NAME: z.string().min(1).optional()
    })
    .refine((value) => value.MEDIA_MODE === 'local' || value.CLOUDINARY_CLOUD_NAME !== undefined, {
        path: ['CLOUDINARY_CLOUD_NAME'],
        message: 'CLOUDINARY_CLOUD_NAME is required when MEDIA_MODE is cloudinary'
    });

export type ApiEnv = z.infer<typeof apiEnvSchema>;
export type MediaEnv = z.infer<typeof mediaEnvSchema>;

/**
 * Validates environment variables. The error names the invalid variables and never
 * includes their values.
 */
export function parseEnv<TSchema extends z.ZodType>({
    schema,
    source
}: {
    readonly schema: TSchema;
    readonly source: Readonly<Record<string, string | undefined>>;
}): z.output<TSchema> {
    const result = schema.safeParse(source);
    if (!result.success) {
        const names = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))];
        throw new Error(`Invalid environment variables: ${names.join(', ')}`);
    }
    return result.data;
}
