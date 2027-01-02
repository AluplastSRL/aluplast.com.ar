import {
    branchAdminResponseSchema,
    branchListResponseSchema,
    faqAdminResponseSchema,
    faqListResponseSchema,
    newsItemAdminDetailSchema,
    newsItemListResponseSchema,
    type PublicationStatus,
    partnerAdminResponseSchema,
    partnerListResponseSchema,
    projectAdminDetailSchema,
    projectListResponseSchema,
    serviceAdminResponseSchema,
    serviceListResponseSchema,
    siteContentAdminResponseSchema,
    siteContentListResponseSchema
} from '@repo/schemas';
import type { z } from 'zod';
import { BlockedError } from '../http-client.ts';
import type { LoadApi } from './api.ts';
import type { MediaLoader } from './files.ts';
import type { Journal } from './journal.ts';
import type { ContentPlan } from './plan-content.ts';

/** For the logo of a company whose name is not known. */
const PARTNER_ALT = 'Logo de una empresa que confía en Aluplast';

/** Title of a block with a picture. */
export const blockAlt = (data: object): string =>
    'title' in data && typeof data.title === 'string' ? data.title : 'Aluplast';

/** What every step of the load needs. */
export interface LoadContext {
    readonly api: LoadApi;
    readonly media: MediaLoader;
    readonly journal: Journal;
}

interface Row {
    readonly id: string;
    readonly status: PublicationStatus;
    readonly deletedAt: string | null;
}

/**
 * Creates and publishes something with the common cycle, unless it is already there. A draft is
 * published, because an interrupted run leaves them; the rest is never touched again, and what
 * somebody sent to the trash stays there.
 */
export async function ensurePublished<TRow extends Row>({
    context: { api, journal },
    what,
    path,
    name,
    existing,
    schema,
    prepare,
    complete
}: {
    readonly context: LoadContext;
    readonly what: string;
    readonly path: string;
    readonly name: string;
    readonly existing: Row | undefined;
    readonly schema: z.ZodType<TRow>;
    /** Values of the new row, or `null` if it cannot be created. */
    readonly prepare: () => Promise<object | null>;
    /** What is saved apart when it is created, before publishing. */
    readonly complete?: (id: string) => Promise<void>;
}): Promise<string | null> {
    if (existing?.deletedAt) return null;
    if (existing !== undefined && existing.status !== 'draft') return existing.id;
    try {
        let id = existing?.id;
        if (id === undefined) {
            const body = await prepare();
            if (body === null) return null;
            id = (await api.send({ method: 'POST', path, body, schema })).id;
            await complete?.(id);
        }
        await api.send({ method: 'POST', path: `${path}/${id}/publish`, schema });
        journal.created(what);
        return id;
    } catch (error) {
        if (error instanceof BlockedError) throw error;
        journal.problem(`${what}, ${name}: ${error instanceof Error ? error.message : 'falló'}`);
        return null;
    }
}

/** Loads projects, news, services, branches, partners, questions and the fixed blocks. */
export async function loadContent({
    context,
    plan
}: {
    readonly context: LoadContext;
    readonly plan: ContentPlan;
}): Promise<void> {
    const { api, media, journal } = context;
    const coverOf = async (url: string | null, altText: string): Promise<string | null> =>
        url === null ? null : ((await media.load({ urls: [url], altText }))[0] ?? null);

    const projects = await api.listWithTrash({
        path: '/admin/projects',
        schema: projectListResponseSchema
    });
    for (const { values, mediaUrls } of plan.projects) {
        await ensurePublished({
            context,
            what: 'Obras',
            path: '/admin/projects',
            name: values.title,
            existing: projects.find(
                ({ site, slug }) => site === values.site && slug === values.slug
            ),
            schema: projectAdminDetailSchema,
            prepare: async () => values,
            complete: async (id) => {
                await api.send({
                    method: 'PUT',
                    path: `/admin/projects/${id}/media`,
                    body: {
                        mediaIds: await media.load({ urls: mediaUrls, altText: values.title })
                    },
                    schema: projectAdminDetailSchema
                });
            }
        });
    }

    const news = await api.listWithTrash({
        path: '/admin/news',
        schema: newsItemListResponseSchema
    });
    for (const values of plan.news) {
        const address = values.kind === 'social_post' ? values.externalUrl : null;
        await ensurePublished({
            context,
            what: 'Novedades',
            path: '/admin/news',
            name: values.title,
            existing: news.find(({ externalUrl }) => externalUrl === address),
            schema: newsItemAdminDetailSchema,
            prepare: async () => values
        });
    }

    const services = await api.listWithTrash({
        path: '/admin/services',
        schema: serviceListResponseSchema
    });
    for (const { values, coverUrl } of plan.services) {
        await ensurePublished({
            context,
            what: 'Servicios',
            path: '/admin/services',
            name: values.name,
            existing: services.find(({ slug }) => slug === values.slug),
            schema: serviceAdminResponseSchema,
            prepare: async () => ({ ...values, coverMediaId: await coverOf(coverUrl, values.name) })
        });
    }

    const branches = await api.listWithTrash({
        path: '/admin/branches',
        schema: branchListResponseSchema
    });
    for (const values of plan.branches) {
        await ensurePublished({
            context,
            what: 'Sucursales',
            path: '/admin/branches',
            name: values.name,
            existing: branches.find(({ slug }) => slug === values.slug),
            schema: branchAdminResponseSchema,
            prepare: async () => values
        });
    }

    const partners = await api.listWithTrash({
        path: '/admin/partners',
        schema: partnerListResponseSchema
    });
    for (const { values, logoUrl } of plan.partners) {
        // Some have no name: the logo is what tells them apart, and none exists without it.
        const logoMediaId = await coverOf(logoUrl, values.name ?? PARTNER_ALT);
        if (logoMediaId === null) continue;
        await ensurePublished({
            context,
            what: 'Empresas',
            path: '/admin/partners',
            name: values.name ?? logoUrl,
            existing: partners.find((partner) => partner.logoMediaId === logoMediaId),
            schema: partnerAdminResponseSchema,
            prepare: async () => ({ ...values, logoMediaId })
        });
    }

    const faqs = await api.listWithTrash({ path: '/admin/faqs', schema: faqListResponseSchema });
    for (const values of plan.faqs) {
        await ensurePublished({
            context,
            what: 'Preguntas',
            path: '/admin/faqs',
            name: values.question,
            existing: faqs.find(
                ({ site, question }) => site === values.site && question === values.question
            ),
            schema: faqAdminResponseSchema,
            prepare: async () => values
        });
    }

    for (const { site, key, data, imageUrl } of plan.blocks) {
        const path = `/admin/sites/${site}/contents`;
        const { items } = await api.send({
            method: 'GET',
            path,
            schema: siteContentListResponseSchema
        });
        if (items.some((item) => item.key === key)) continue;
        const imageMediaId = await coverOf(imageUrl, blockAlt(data));
        await api.send({
            method: 'PUT',
            path: `${path}/${key}`,
            body: { data: imageMediaId === null ? data : { ...data, imageMediaId } },
            schema: siteContentAdminResponseSchema
        });
        journal.created('Textos fijos');
    }
}
