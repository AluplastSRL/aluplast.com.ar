import {
    categoryAdminResponseSchema,
    categoryListResponseSchema,
    finishAdminResponseSchema,
    finishListResponseSchema,
    productAdminListResponseSchema,
    productAdminResponseSchema,
    projectAdminDetailSchema,
    projectListResponseSchema,
    type Site,
    serviceAdminResponseSchema,
    serviceListResponseSchema,
    siteContentAdminResponseSchema,
    siteContentListResponseSchema
} from '@repo/schemas';
import type { z } from 'zod';
import { loadProductMedia } from './load-catalog.ts';
import { blockAlt, type LoadContext } from './load-content.ts';
import type { CatalogPlan } from './plan-catalog.ts';
import type { ContentPlan } from './plan-content.ts';

/**
 * Adds the files to what an earlier run loaded without them, because it was asked to or because
 * the API had no storage yet, or a file failed. What is already there keeps its place, and what
 * somebody took out does not come back while other files remain.
 */
export async function completeFiles({
    context: { api, media, journal },
    catalog,
    content
}: {
    readonly context: LoadContext;
    readonly catalog: CatalogPlan;
    readonly content: ContentPlan;
}): Promise<void> {
    const completed = 'Completados con sus archivos';

    const products = await api.listAll({
        path: '/admin/products',
        schema: productAdminListResponseSchema
    });
    for (const { id, cover, publications } of products) {
        const planned = catalog.products.find(({ site, slug }) =>
            publications.some((item) => item.site === site && item.slug === slug)
        );
        if (planned === undefined) continue;
        const files = await loadProductMedia({ media, product: planned });
        if (cover !== null && !files.some(({ mediaId }) => media.isNew(mediaId))) continue;
        const path = `/admin/products/${id}`;
        const schema = productAdminResponseSchema;
        const product = await api.send({ method: 'GET', path, schema });
        const current = product.media.map(({ mediaId, role, productLineId, variantId }) => ({
            mediaId,
            role,
            productLineId,
            variantId
        }));
        const missing = files.filter(
            ({ mediaId, role }) =>
                (media.isNew(mediaId) || !current.some((item) => item.role === role)) &&
                !current.some((item) => item.mediaId === mediaId)
        );
        if (missing.length === 0) continue;
        await api.send({
            method: 'PUT',
            path: `${path}/media`,
            body: { media: [...current, ...missing] },
            schema
        });
        journal.created(completed);
    }

    const projects = await api.listAll({
        path: '/admin/projects',
        schema: projectListResponseSchema
    });
    for (const { id, site, slug } of projects) {
        const planned = content.projects.find(
            ({ values }) => values.site === site && values.slug === slug
        );
        if (planned === undefined) continue;
        const path = `/admin/projects/${id}`;
        const schema = projectAdminDetailSchema;
        const project = await api.send({ method: 'GET', path, schema });
        const files = await media.load({
            urls: planned.mediaUrls,
            altText: planned.values.title
        });
        const current = project.media.map(({ id: mediaId }) => mediaId);
        // A run without files can still have loaded a video.
        const hasImages = project.media.some(({ kind }) => kind === 'image');
        const missing = files.filter(
            (mediaId) => (media.isNew(mediaId) || !hasImages) && !current.includes(mediaId)
        );
        if (missing.length === 0) continue;
        const body = { mediaIds: [...current, ...missing] };
        await api.send({ method: 'PUT', path: `${path}/media`, body, schema });
        journal.created(completed);
    }

    /** Image of a single field, such as a cover. */
    const completeField = async (input: {
        readonly path: string;
        readonly field: string;
        readonly current: string | null | undefined;
        readonly url: string | null | undefined;
        readonly altText: string;
        readonly schema: z.ZodType;
    }): Promise<void> => {
        const { path, field, current, url, altText, schema } = input;
        if (!url) return;
        if (current !== null) return media.describe({ url, altText });
        const [mediaId] = await media.load({ urls: [url], altText });
        if (mediaId === undefined) return;
        await api.send({ method: 'PATCH', path, body: { [field]: mediaId }, schema });
        journal.created(completed);
    };
    const matches = (row: { site: Site; slug: string }, planned: typeof row): boolean =>
        row.site === planned.site && row.slug === planned.slug;
    for (const row of await api.listAll({
        path: '/admin/categories',
        schema: categoryListResponseSchema
    })) {
        await completeField({
            path: `/admin/categories/${row.id}`,
            field: 'coverMediaId',
            current: row.coverMediaId,
            altText: row.name,
            url: catalog.categories.find(({ values }) => matches(row, values))?.coverUrl,
            schema: categoryAdminResponseSchema
        });
    }
    for (const row of await api.listAll({
        path: '/admin/finishes',
        schema: finishListResponseSchema
    })) {
        await completeField({
            path: `/admin/finishes/${row.id}`,
            field: 'swatchMediaId',
            current: row.swatchMediaId,
            altText: row.name,
            url: catalog.finishes.find(({ values }) => values.slug === row.slug)?.swatchUrl,
            schema: finishAdminResponseSchema
        });
    }
    for (const row of await api.listAll({
        path: '/admin/services',
        schema: serviceListResponseSchema
    })) {
        await completeField({
            path: `/admin/services/${row.id}`,
            field: 'coverMediaId',
            current: row.coverMediaId,
            altText: row.name,
            url: content.services.find(({ values }) => matches(row, values))?.coverUrl,
            schema: serviceAdminResponseSchema
        });
    }

    for (const { site, key, imageUrl } of content.blocks) {
        if (imageUrl === null) continue;
        const path = `/admin/sites/${site}/contents`;
        const schema = siteContentListResponseSchema;
        const { items } = await api.send({ method: 'GET', path, schema });
        const data = items.find((item) => item.key === key)?.data;
        if (data === undefined || !('imageMediaId' in data)) continue;
        const altText = blockAlt(data);
        if (data.imageMediaId !== null) {
            await media.describe({ url: imageUrl, altText });
            continue;
        }
        const [imageMediaId] = await media.load({ urls: [imageUrl], altText });
        if (imageMediaId === undefined) continue;
        await api.send({
            method: 'PUT',
            path: `${path}/${key}`,
            body: { data: { ...data, imageMediaId } },
            schema: siteContentAdminResponseSchema
        });
        journal.created(completed);
    }
}
