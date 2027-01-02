import { z } from 'zod';
import {
    emailSchema,
    idSchema,
    markdownSchema,
    nameSchema,
    phoneSchema,
    seoFields,
    singleLine,
    summarySchema,
    timestampFields,
    webUrlSchema
} from '../common/fields.ts';
import { siteSchema, socialNetworkSchema } from '../enums.ts';
import { mediaPublicSchema } from '../media/media.schema.ts';

/** Link to an internal path or to another website. */
const linkSchema = z.strictObject({
    label: singleLine({ max: 80 }),
    href: z.union([
        z
            .string()
            .max(500)
            .regex(/^\/(?![/\\])[^\s\\]*$/, 'Must be an internal path'),
        webUrlSchema
    ])
});

/**
 * Fixed blocks of each site. Every key has its own shape: this is not a page builder,
 * and a new block needs a new entry here and a component in the site.
 */
export const SITE_CONTENT_SCHEMAS = {
    /** Home cover: background video with a static image as fallback. */
    hero: z.strictObject({
        title: nameSchema,
        subtitle: summarySchema.nullable(),
        imageMediaId: idSchema.nullable(),
        videoMediaId: idSchema.nullable(),
        primaryLink: linkSchema.nullable(),
        secondaryLink: linkSchema.nullable()
    }),
    /**
     * Company figures, such as years, people and square metres, over a photo or a silent video.
     * The files have a default because the first blocks were saved without them.
     */
    track_record: z.strictObject({
        title: nameSchema.nullable(),
        imageMediaId: idSchema.nullable().default(null),
        videoMediaId: idSchema.nullable().default(null),
        figures: z
            .array(z.strictObject({ value: singleLine({ max: 40 }), label: nameSchema }))
            .max(6)
    }),
    /** Section that presents Aluplast Design in the institutional home. */
    design_banner: z.strictObject({
        title: nameSchema,
        text: summarySchema.nullable(),
        imageMediaId: idSchema.nullable(),
        link: linkSchema.nullable()
    }),
    /** Video of the factory interior, loaded on demand. */
    factory_video: z.strictObject({
        title: nameSchema.nullable(),
        text: summarySchema.nullable(),
        videoMediaId: idSchema.nullable(),
        posterMediaId: idSchema.nullable()
    }),
    about: z.strictObject({
        title: nameSchema,
        body: markdownSchema,
        imageMediaId: idSchema.nullable()
    }),
    contact: z.strictObject({
        phone: phoneSchema.nullable(),
        whatsapp: phoneSchema.nullable(),
        email: emailSchema.nullable(),
        address: singleLine({ max: 300 }).nullable(),
        socialLinks: z
            .array(z.strictObject({ network: socialNetworkSchema, url: webUrlSchema }))
            .max(10)
    }),
    /** Texts of the quote order form and of its confirmation. */
    order_messages: z.strictObject({
        introduction: summarySchema.nullable(),
        confirmation: summarySchema
    }),
    home_seo: z.strictObject(seoFields)
} as const;

export type SiteContentKey = keyof typeof SITE_CONTENT_SCHEMAS;

export const SITE_CONTENT_KEYS = Object.keys(SITE_CONTENT_SCHEMAS) as [
    SiteContentKey,
    ...SiteContentKey[]
];
export const siteContentKeySchema = z.enum(SITE_CONTENT_KEYS);

export type SiteContentData = {
    [Key in SiteContentKey]: z.infer<(typeof SITE_CONTENT_SCHEMAS)[Key]>;
};

/** Stored block. `data` is validated with the schema of its key before saving. */
export const siteContentSchema = z.object({
    id: idSchema,
    site: siteSchema,
    key: siteContentKeySchema,
    data: z.record(z.string(), z.unknown()),
    ...timestampFields
});
export type SiteContent = z.infer<typeof siteContentSchema>;

export const siteContentParamsSchema = z.object({ site: siteSchema, key: siteContentKeySchema });
export type SiteContentParams = z.infer<typeof siteContentParamsSchema>;

/** Creates or replaces a block. Validate `data` with `parseSiteContent`. */
export const siteContentReplaceSchema = z.strictObject({ data: z.record(z.string(), z.unknown()) });
export type SiteContentReplace = z.infer<typeof siteContentReplaceSchema>;

/** Validates the data of a block with the schema of its key. */
export function parseSiteContent({
    key,
    data
}: {
    readonly key: SiteContentKey;
    readonly data: unknown;
}) {
    const schema: z.ZodType<Record<string, unknown>> = SITE_CONTENT_SCHEMAS[key];
    return schema.safeParse(data);
}

/** Identifiers of the media used by a block: every field whose name ends in `MediaId`. */
export function siteContentMediaIds({
    data
}: {
    readonly data: Readonly<Record<string, unknown>>;
}): string[] {
    return Object.entries(data).flatMap(([key, value]) =>
        key.endsWith('MediaId') && typeof value === 'string' ? [value] : []
    );
}

export const siteContentAdminResponseSchema = siteContentSchema.meta({ id: 'SiteContentAdmin' });
export type SiteContentAdminResponse = z.infer<typeof siteContentAdminResponseSchema>;

export const siteContentListResponseSchema = z
    .object({ items: z.array(siteContentAdminResponseSchema) })
    .meta({ id: 'SiteContentAdminList' });
export type SiteContentListResponse = z.infer<typeof siteContentListResponseSchema>;

/** All the blocks of a site. `media` resolves the identifiers used by the blocks. */
export const siteContentsPublicResponseSchema = z
    .object({
        contents: z.object({
            hero: SITE_CONTENT_SCHEMAS.hero.optional(),
            track_record: SITE_CONTENT_SCHEMAS.track_record.optional(),
            design_banner: SITE_CONTENT_SCHEMAS.design_banner.optional(),
            factory_video: SITE_CONTENT_SCHEMAS.factory_video.optional(),
            about: SITE_CONTENT_SCHEMAS.about.optional(),
            contact: SITE_CONTENT_SCHEMAS.contact.optional(),
            order_messages: SITE_CONTENT_SCHEMAS.order_messages.optional(),
            home_seo: SITE_CONTENT_SCHEMAS.home_seo.optional()
        }),
        media: z.array(mediaPublicSchema)
    })
    .meta({ id: 'SiteContents' });
export type SiteContentsPublicResponse = z.infer<typeof siteContentsPublicResponseSchema>;
