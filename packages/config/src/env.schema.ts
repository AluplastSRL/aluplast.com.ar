import { z } from 'zod';

/** Environment of the HTTP API. */
export const apiEnvSchema = z.object({
    HOST: z.string().min(1).default('127.0.0.1'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4324),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info')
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
