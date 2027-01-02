import { z } from 'zod';

/*
 * Closed value sets of the domain. The arrays also create the PostgreSQL enums, so
 * adding, renaming or removing a value here requires a database migration.
 */

/** Public sites that share the catalog, the panel and the API. */
export const SITES = ['institutional', 'design'] as const;
export const siteSchema = z.enum(SITES);
export type Site = z.infer<typeof siteSchema>;

/** Sites where something shared applies, without repeating. */
export const sitesSchema = z
    .array(siteSchema)
    .min(1)
    .refine((sites) => new Set(sites).size === sites.length, { message: 'Sites must be unique' });

/** Visibility of editable content. Only `published` is ever served publicly. */
export const PUBLICATION_STATUSES = ['draft', 'published', 'archived'] as const;
export const publicationStatusSchema = z.enum(PUBLICATION_STATUSES);
export type PublicationStatus = z.infer<typeof publicationStatusSchema>;

/** Performance tier of an opening line (Gamma, Mónaco, Mediterránea). */
export const LINE_TIERS = ['low', 'medium', 'high'] as const;
export const lineTierSchema = z.enum(LINE_TIERS);
export type LineTier = z.infer<typeof lineTierSchema>;

/** What a finish applies to: aluminium structure or upholstery fabric. */
export const FINISH_KINDS = ['structure', 'fabric'] as const;
export const finishKindSchema = z.enum(FINISH_KINDS);
export type FinishKind = z.infer<typeof finishKindSchema>;

/** Value type of a filterable attribute. */
export const ATTRIBUTE_TYPES = ['option', 'boolean', 'number'] as const;
export const attributeTypeSchema = z.enum(ATTRIBUTE_TYPES);
export type AttributeType = z.infer<typeof attributeTypeSchema>;

/** Commercial availability of a variant. It never promises stock. */
export const VARIANT_AVAILABILITIES = ['available', 'consult_only', 'unavailable'] as const;
export const variantAvailabilitySchema = z.enum(VARIANT_AVAILABILITIES);
export type VariantAvailability = z.infer<typeof variantAvailabilitySchema>;

/** Reason that links two products. */
export const PRODUCT_RELATION_KINDS = ['recommended', 'complementary', 'compatible'] as const;
export const productRelationKindSchema = z.enum(PRODUCT_RELATION_KINDS);
export type ProductRelationKind = z.infer<typeof productRelationKindSchema>;

export const CURRENCIES = ['ARS', 'USD'] as const;
export const currencySchema = z.enum(CURRENCIES);
export type Currency = z.infer<typeof currencySchema>;

export const MEDIA_KINDS = ['image', 'video', 'document'] as const;
export const mediaKindSchema = z.enum(MEDIA_KINDS);
export type MediaKind = z.infer<typeof mediaKindSchema>;

/** `pending` until the upload is confirmed. Only `ready` media can be linked. */
export const MEDIA_STATUSES = ['pending', 'ready'] as const;
export const mediaStatusSchema = z.enum(MEDIA_STATUSES);
export type MediaStatus = z.infer<typeof mediaStatusSchema>;

export const MEDIA_PROVIDERS = ['local', 'cloudinary', 'youtube'] as const;
export const mediaProviderSchema = z.enum(MEDIA_PROVIDERS);
export type MediaProvider = z.infer<typeof mediaProviderSchema>;

/** Purpose of a media file inside a product page. */
export const PRODUCT_MEDIA_ROLES = [
    'gallery',
    'render',
    'operation_video',
    'instructions',
    'datasheet'
] as const;
export const productMediaRoleSchema = z.enum(PRODUCT_MEDIA_ROLES);
export type ProductMediaRole = z.infer<typeof productMediaRoleSchema>;

export const NEWS_KINDS = ['article', 'social_post'] as const;
export const newsKindSchema = z.enum(NEWS_KINDS);
export type NewsKind = z.infer<typeof newsKindSchema>;

export const SOCIAL_NETWORKS = ['facebook', 'instagram', 'youtube', 'tiktok'] as const;
export const socialNetworkSchema = z.enum(SOCIAL_NETWORKS);
export type SocialNetwork = z.infer<typeof socialNetworkSchema>;

export const BRANCH_KINDS = ['factory', 'showroom'] as const;
export const branchKindSchema = z.enum(BRANCH_KINDS);
export type BranchKind = z.infer<typeof branchKindSchema>;

export const REVIEW_SOURCES = ['google', 'manual'] as const;
export const reviewSourceSchema = z.enum(REVIEW_SOURCES);
export type ReviewSource = z.infer<typeof reviewSourceSchema>;

/** `automatic` redirects are created when the address of published content changes. */
export const REDIRECT_ORIGINS = ['automatic', 'manual'] as const;
export const redirectOriginSchema = z.enum(REDIRECT_ORIGINS);
export type RedirectOrigin = z.infer<typeof redirectOriginSchema>;

/** Follow-up of an order: `new` → `in_progress` → `closed`. */
export const ORDER_STATUSES = ['new', 'in_progress', 'closed'] as const;
export const orderStatusSchema = z.enum(ORDER_STATUSES);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

/** Result recorded when an order is closed. */
export const ORDER_OUTCOMES = ['sale', 'no_sale', 'discarded'] as const;
export const orderOutcomeSchema = z.enum(ORDER_OUTCOMES);
export type OrderOutcome = z.infer<typeof orderOutcomeSchema>;

export const ORDER_EVENT_TYPES = [
    'created',
    'taken',
    'assigned',
    'closed',
    'reopened',
    'note'
] as const;
export const orderEventTypeSchema = z.enum(ORDER_EVENT_TYPES);
export type OrderEventType = z.infer<typeof orderEventTypeSchema>;

/** Follow-up of a message of the contact form. */
export const INQUIRY_STATUSES = ['new', 'answered'] as const;
export const inquiryStatusSchema = z.enum(INQUIRY_STATUSES);
export type InquiryStatus = z.infer<typeof inquiryStatusSchema>;

export const CUSTOMER_TYPES = ['individual', 'company'] as const;
export const customerTypeSchema = z.enum(CUSTOMER_TYPES);
export type CustomerType = z.infer<typeof customerTypeSchema>;

export const USER_ROLES = ['admin', 'user', 'comercial'] as const;
export const userRoleSchema = z.enum(USER_ROLES);
export type UserRole = z.infer<typeof userRoleSchema>;

/** `invited` users have not set their password yet. */
export const USER_STATUSES = ['invited', 'active', 'disabled'] as const;
export const userStatusSchema = z.enum(USER_STATUSES);
export type UserStatus = z.infer<typeof userStatusSchema>;

export const AUDIT_ACTIONS = [
    'create',
    'update',
    'publish',
    'archive',
    'delete',
    'restore',
    'purge',
    'reorder',
    'take',
    'assign',
    'close',
    'reopen',
    'export',
    'invite',
    'enable',
    'disable',
    'retry'
] as const;
export const auditActionSchema = z.enum(AUDIT_ACTIONS);
export type AuditAction = z.infer<typeof auditActionSchema>;

export const EMAIL_KINDS = [
    'order_notification',
    'order_copy',
    'user_invitation',
    'password_reset',
    'inquiry_notification'
] as const;
export const emailKindSchema = z.enum(EMAIL_KINDS);
export type EmailKind = z.infer<typeof emailKindSchema>;

export const EMAIL_STATUSES = ['pending', 'sent', 'failed'] as const;
export const emailStatusSchema = z.enum(EMAIL_STATUSES);
export type EmailStatus = z.infer<typeof emailStatusSchema>;
