import {
    attributeAdminResponseSchema,
    attributeListResponseSchema,
    categoryAdminResponseSchema,
    categoryListResponseSchema,
    finishAdminResponseSchema,
    finishListResponseSchema,
    lineAdminResponseSchema,
    lineListResponseSchema,
    type ProductAdminResponse,
    productAdminListResponseSchema,
    productAdminResponseSchema
} from '@repo/schemas';
import { z } from 'zod';
import { BlockedError } from '../http-client.ts';
import type { MediaLoader } from './files.ts';
import { ensurePublished, type LoadContext } from './load-content.ts';
import type { CatalogPlan, PlannedAttribute, PlannedProduct } from './plan-catalog.ts';
import { toSlug } from './text.ts';

/** Identifiers that the API gave to what the products use, by address or key. */
interface CatalogIds {
    readonly categories: ReadonlyMap<string, string>;
    readonly lines: ReadonlyMap<string, string>;
    readonly finishes: ReadonlyMap<string, string>;
    readonly attributes: ReadonlyMap<
        string,
        { readonly id: string; readonly options: ReadonlyMap<string, string> }
    >;
}

const required = <T>(map: ReadonlyMap<string, T>, key: string): T => {
    const value = map.get(key);
    if (value === undefined) throw new Error(`falta «${key}», que no se pudo cargar antes`);
    return value;
};

async function loadAttributes({
    context: { api, journal },
    attributes
}: {
    readonly context: LoadContext;
    readonly attributes: readonly PlannedAttribute[];
}): Promise<CatalogIds['attributes']> {
    const { items } = await api.send({
        method: 'GET',
        path: '/admin/attributes',
        schema: attributeListResponseSchema
    });
    const loaded = new Map<string, { id: string; options: Map<string, string> }>();
    for (const { values, options } of attributes) {
        let attribute = items.find(({ key }) => key === values.key);
        if (attribute === undefined) {
            attribute = await api.send({
                method: 'POST',
                path: '/admin/attributes',
                body: values,
                schema: attributeAdminResponseSchema
            });
            journal.created('Atributos');
        }
        for (const name of options) {
            const slug = toSlug({ text: name });
            if (attribute.options.some((option) => option.slug === slug)) continue;
            attribute = await api.send({
                method: 'POST',
                path: `/admin/attributes/${attribute.id}/options`,
                body: { name, slug },
                schema: attributeAdminResponseSchema
            });
        }
        loaded.set(values.key, {
            id: attribute.id,
            options: new Map(attribute.options.map(({ slug, id }) => [slug, id]))
        });
    }
    return loaded;
}

/** Loads the files of a product, with the place that each one takes in it. */
export async function loadProductMedia({
    media,
    product: { imageUrls, documentUrls, values }
}: {
    readonly media: MediaLoader;
    readonly product: PlannedProduct;
}) {
    const altText = values.name;
    const [images, documents] = await Promise.all([
        media.load({ urls: imageUrls, altText }),
        media.load({ urls: documentUrls, altText })
    ]);
    return [
        ...images.map((mediaId) => ({ mediaId, role: 'gallery' })),
        ...documents.map((mediaId) => ({ mediaId, role: 'datasheet' }))
    ];
}

const doneSchema = z.object({ done: z.literal(true) });

/** Takes away half a product. */
async function discard({
    api,
    id,
    isPermanent
}: {
    readonly api: LoadContext['api'];
    readonly id: string;
    readonly isPermanent: boolean;
}): Promise<void> {
    const path = `/admin/products/${id}`;
    await api.send({ method: 'DELETE', path, schema: productAdminResponseSchema });
    if (!isPermanent) return;
    await api.send({ method: 'POST', path: `${path}/purge`, schema: doneSchema });
}

type Save = (method: 'POST' | 'PUT', path: string, body: unknown) => Promise<ProductAdminResponse>;

interface Choices {
    readonly lineIds: readonly string[];
    readonly finishIds: readonly string[];
    readonly isCombination: boolean;
}

const findChoices = ({
    ids,
    product: { lineSlugs, finishSlugs, isCombination }
}: {
    readonly ids: CatalogIds;
    readonly product: PlannedProduct;
}): Choices => ({
    lineIds: lineSlugs.map((slug) => required(ids.lines, slug)),
    finishIds: finishSlugs.map((slug) => required(ids.finishes, slug)),
    isCombination
});

/** Adds the lines, colors and fabrics of a product. */
async function saveChoices({
    save,
    choices: { lineIds, finishIds, isCombination }
}: {
    readonly save: Save;
    readonly choices: Choices;
}): Promise<void> {
    let productLineId: string | null = null;
    for (const [position, lineId] of lineIds.entries()) {
        const { lines } = await save('POST', '/lines', { lineId, position });
        productLineId ??= lines[0]?.id ?? null;
    }
    if (finishIds.length === 0) return;
    const finishes = finishIds.map((finishId) => ({ finishId, productLineId: null }));
    await save('PUT', '/finishes', { finishes });
    if (!isCombination) return;
    // Without a price, the combination can only be consulted.
    await save('POST', '/variants', { productLineId, availability: 'consult_only', finishIds });
}

/**
 * Gives its lines and colors to a door or window that an earlier run loaded without colors. The
 * colors are saved last, so a run that is cut between both is finished by the next one.
 */
async function completeChoices({
    context: { api, journal },
    ids,
    product,
    id
}: {
    readonly context: LoadContext;
    readonly ids: CatalogIds;
    readonly product: PlannedProduct;
    readonly id: string;
}): Promise<void> {
    if (product.isCombination || product.finishSlugs.length === 0) return;
    const path = `/admin/products/${id}`;
    const schema = productAdminResponseSchema;
    const { lines, finishes, variants } = await api.send({ method: 'GET', path, schema });
    const choices = findChoices({ ids, product });
    const isEdited = lines.some(({ lineId }) => !choices.lineIds.includes(lineId));
    if (isEdited || finishes.length + variants.length > 0) return;
    const saved = new Set(lines.map(({ lineId }) => lineId));
    await saveChoices({
        save: (method, part, body) => api.send({ method, path: `${path}${part}`, body, schema }),
        choices: { ...choices, lineIds: choices.lineIds.filter((id) => !saved.has(id)) }
    });
    journal.created('Completados con sus líneas y colores');
}

/** Creates a product with all its parts and adds it to its site at the end. */
async function createProduct({
    context: { api, media, journal },
    ids,
    product
}: {
    readonly context: LoadContext;
    readonly ids: CatalogIds;
    readonly product: PlannedProduct;
}): Promise<void> {
    const { site, slug, legacyUrl, isFeatured, position } = product;
    // Before creating anything, so what is missing does not leave half a product.
    const categoryIds = product.categorySlugs.map((key) =>
        required(ids.categories, `${site}/${key}`)
    );
    const choices = findChoices({ ids, product });
    const values = product.attributes.map(({ key, options }) => {
        const attribute = required(ids.attributes, key);
        const optionIds = options.map((option) => required(attribute.options, option));
        return { type: 'option', attributeId: attribute.id, optionIds };
    });
    const files = await loadProductMedia({ media, product });

    const schema = productAdminResponseSchema;
    const { id } = await api.send({
        method: 'POST',
        path: '/admin/products',
        body: product.values,
        schema
    });
    const base = `/admin/products/${id}`;
    const save: Save = (method, path, body) =>
        api.send({ method, path: `${base}${path}`, body, schema });
    try {
        for (const model of product.models) await save('POST', '/models', model);
        await saveChoices({ save, choices });
        if (values.length > 0) await save('PUT', '/attributes', { values });
        if (files.length > 0) await save('PUT', '/media', { media: files });
        await save('POST', '/publications', {
            site,
            slug,
            legacyUrl,
            isFeatured,
            position,
            categoryIds
        });
        if (product.isPublished) {
            await api.send({
                method: 'POST',
                path: `${base}/publications/${site}/publish`,
                schema
            });
        }
        journal.created(product.isPublished ? 'Productos' : 'Productos en borrador');
    } catch (error) {
        // Removed for good, because in the trash it would keep its address. If this fails too,
        // the next run deals with what was left.
        await discard({ api, id, isPermanent: true }).catch(() => undefined);
        throw error;
    }
}

/** Loads categories, lines, finishes and attributes, and then the products that use them. */
export async function loadCatalog({
    context,
    plan
}: {
    readonly context: LoadContext;
    readonly plan: CatalogPlan;
}): Promise<void> {
    const { api, media, journal } = context;
    const coverOf = async (url: string | null, altText: string): Promise<string | null> =>
        url === null ? null : ((await media.load({ urls: [url], altText }))[0] ?? null);
    const categories = new Map<string, string>();
    const lines = new Map<string, string>();
    const finishes = new Map<string, string>();
    const keep = (map: Map<string, string>, key: string, id: string | null): void => {
        if (id !== null) map.set(key, id);
    };

    const currentCategories = await api.listWithTrash({
        path: '/admin/categories',
        schema: categoryListResponseSchema
    });
    for (const { values, parentSlug, coverUrl } of plan.categories) {
        const { site, slug, name } = values;
        const id = await ensurePublished({
            context,
            what: 'Categorías',
            path: '/admin/categories',
            name,
            existing: currentCategories.find((row) => row.site === site && row.slug === slug),
            schema: categoryAdminResponseSchema,
            prepare: async () => ({
                ...values,
                parentId:
                    parentSlug === null ? null : required(categories, `${site}/${parentSlug}`),
                coverMediaId: await coverOf(coverUrl, name)
            })
        });
        keep(categories, `${site}/${slug}`, id);
    }

    const currentLines = await api.listWithTrash({
        path: '/admin/lines',
        schema: lineListResponseSchema
    });
    for (const values of plan.lines) {
        const id = await ensurePublished({
            context,
            what: 'Líneas',
            path: '/admin/lines',
            name: values.name,
            existing: currentLines.find(({ slug }) => slug === values.slug),
            schema: lineAdminResponseSchema,
            prepare: async () => values
        });
        keep(lines, values.slug, id);
    }

    const currentFinishes = await api.listWithTrash({
        path: '/admin/finishes',
        schema: finishListResponseSchema
    });
    for (const { values, swatchUrl } of plan.finishes) {
        const id = await ensurePublished({
            context,
            what: 'Colores y telas',
            path: '/admin/finishes',
            name: values.name,
            existing: currentFinishes.find(({ slug }) => slug === values.slug),
            schema: finishAdminResponseSchema,
            prepare: async () => ({
                ...values,
                swatchMediaId: await coverOf(swatchUrl, values.name)
            })
        });
        keep(finishes, values.slug, id);
    }

    const attributes = await loadAttributes({ context, attributes: plan.attributes });
    const ids = { categories, lines, finishes, attributes };
    const stored = await api.listWithTrash({
        path: '/admin/products',
        schema: productAdminListResponseSchema
    });
    for (const product of plan.products) {
        const { site, slug, values, isPublished } = product;
        const current = stored.find(({ publications }) =>
            publications.some((item) => item.site === site && item.slug === slug)
        );
        try {
            if (current === undefined) {
                // An interrupted run can leave a product that never reached its site. It goes to
                // the trash and not away, in case somebody was working on it.
                for (const { id, name, publications, deletedAt } of stored) {
                    if (name !== values.name || publications.length > 0 || deletedAt) continue;
                    await discard({ api, id, isPermanent: false });
                    journal.note(`A la papelera, sin terminar de cargar: ${name}`);
                }
                await createProduct({ context, ids, product });
                continue;
            }
            if (current.deletedAt === null) {
                await completeChoices({ context, ids, product, id: current.id });
            }
            if (
                isPublished &&
                current.deletedAt === null &&
                current.publications.some((item) => item.site === site && item.status === 'draft')
            ) {
                await api.send({
                    method: 'POST',
                    path: `/admin/products/${current.id}/publications/${site}/publish`,
                    schema: productAdminResponseSchema
                });
                journal.created('Productos');
            }
        } catch (error) {
            if (error instanceof BlockedError) throw error;
            const reason = error instanceof Error ? error.message : 'falló';
            journal.problem(`Producto ${site}/${slug}: ${reason}`);
        }
    }
}
