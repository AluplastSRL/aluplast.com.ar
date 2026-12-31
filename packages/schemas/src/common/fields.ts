import { z } from 'zod';

/** Opaque identifier of every entity, in lowercase as the database returns it. */
export const idSchema = z.uuid().toLowerCase();

/** UTC instant in ISO 8601 with milliseconds, as stored and as sent over HTTP. */
export const timestampSchema = z.iso.datetime();

/** URL segment: lowercase ASCII words separated by single hyphens, without `.html`. */
export const slugSchema = z
    .string()
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Must be lowercase words separated by hyphens');

/** Text without line breaks or other control characters, trimmed and never empty. */
export function singleLine({ max }: { readonly max: number }) {
    return z
        .string()
        .trim()
        .min(1)
        .max(max)
        .regex(/^\P{Cc}*$/u, 'Must be a single line');
}

export const nameSchema = singleLine({ max: 200 });

/** Text with line breaks. Other control characters are rejected: PostgreSQL has no NUL. */
export function freeText({ max }: { readonly max: number }) {
    return z
        .string()
        .trim()
        .min(1)
        .max(max)
        .regex(/^[\P{Cc}\t\n\r]*$/u, 'Must not have control characters');
}

/** Paragraph-sized plain text. */
export const summarySchema = freeText({ max: 600 });

/**
 * Long text in Markdown. Consumers must render it without raw HTML, and only with links to
 * pages of the site or with `http`, `https`, `mailto` and `tel`: the text is not checked here.
 */
export const markdownSchema = freeText({ max: 20_000 });

/** Zero-based manual order. Ties are resolved by name or creation date. */
export const positionSchema = z.int().min(0).max(100_000);

/** Absolute web address. Other protocols, such as `javascript:`, are rejected. */
export const webUrlSchema = z.url({ protocol: /^https?$/ }).max(2048);

export const emailSchema = z.email().max(254);

/** Phone as written by people. It is validated loosely because sources differ. */
export const phoneSchema = z
    .string()
    .trim()
    .min(6)
    .max(30)
    .regex(/^\+?(?:[ ()./-]*\d){6,}[ ()./-]*$/, 'Must be a phone number');

/** Hexadecimal color, for example `#1a2b3c`. */
export const hexColorSchema = z.string().regex(/^#[0-9a-f]{6}$/i, 'Must be a #rrggbb color');

/** Search metadata. `null` means that the site derives it from the content. */
export const seoFields = {
    seoTitle: freeText({ max: 120 }).nullable(),
    seoDescription: freeText({ max: 320 }).nullable()
};

/** Columns written by the server in every editable entity. */
export const timestampFields = { createdAt: timestampSchema, updatedAt: timestampSchema };

/** Entities with trash: a date in `deletedAt` hides the row until restored or purged. */
export const trashFields = { ...timestampFields, deletedAt: timestampSchema.nullable() };
