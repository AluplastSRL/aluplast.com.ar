import {
    ATTRIBUTE_TYPES,
    AUDIT_ACTIONS,
    BRANCH_KINDS,
    CURRENCIES,
    CUSTOMER_TYPES,
    EMAIL_KINDS,
    EMAIL_STATUSES,
    FINISH_KINDS,
    INQUIRY_STATUSES,
    LINE_TIERS,
    MEDIA_KINDS,
    MEDIA_PROVIDERS,
    MEDIA_STATUSES,
    NEWS_KINDS,
    ORDER_EVENT_TYPES,
    ORDER_OUTCOMES,
    ORDER_STATUSES,
    PRODUCT_MEDIA_ROLES,
    PRODUCT_RELATION_KINDS,
    PUBLICATION_STATUSES,
    REDIRECT_ORIGINS,
    REVIEW_SOURCES,
    SITES,
    SOCIAL_NETWORKS,
    USER_ROLES,
    VARIANT_AVAILABILITIES
} from '@repo/schemas';
import { pgEnum } from 'drizzle-orm/pg-core';

/* PostgreSQL enums. Their values always come from `@repo/schemas`. */

export const siteEnum = pgEnum('site', SITES);
export const publicationStatusEnum = pgEnum('publication_status', PUBLICATION_STATUSES);
export const lineTierEnum = pgEnum('line_tier', LINE_TIERS);
export const finishKindEnum = pgEnum('finish_kind', FINISH_KINDS);
export const attributeTypeEnum = pgEnum('attribute_type', ATTRIBUTE_TYPES);
export const variantAvailabilityEnum = pgEnum('variant_availability', VARIANT_AVAILABILITIES);
export const productRelationKindEnum = pgEnum('product_relation_kind', PRODUCT_RELATION_KINDS);
export const currencyEnum = pgEnum('currency', CURRENCIES);
export const mediaKindEnum = pgEnum('media_kind', MEDIA_KINDS);
export const mediaStatusEnum = pgEnum('media_status', MEDIA_STATUSES);
export const mediaProviderEnum = pgEnum('media_provider', MEDIA_PROVIDERS);
export const productMediaRoleEnum = pgEnum('product_media_role', PRODUCT_MEDIA_ROLES);
export const newsKindEnum = pgEnum('news_kind', NEWS_KINDS);
export const socialNetworkEnum = pgEnum('social_network', SOCIAL_NETWORKS);
export const branchKindEnum = pgEnum('branch_kind', BRANCH_KINDS);
export const reviewSourceEnum = pgEnum('review_source', REVIEW_SOURCES);
export const redirectOriginEnum = pgEnum('redirect_origin', REDIRECT_ORIGINS);
export const orderStatusEnum = pgEnum('order_status', ORDER_STATUSES);
export const orderOutcomeEnum = pgEnum('order_outcome', ORDER_OUTCOMES);
export const orderEventTypeEnum = pgEnum('order_event_type', ORDER_EVENT_TYPES);
export const inquiryStatusEnum = pgEnum('inquiry_status', INQUIRY_STATUSES);
export const customerTypeEnum = pgEnum('customer_type', CUSTOMER_TYPES);
export const userRoleEnum = pgEnum('user_role', USER_ROLES);
export const auditActionEnum = pgEnum('audit_action', AUDIT_ACTIONS);
export const emailKindEnum = pgEnum('email_kind', EMAIL_KINDS);
export const emailStatusEnum = pgEnum('email_status', EMAIL_STATUSES);
