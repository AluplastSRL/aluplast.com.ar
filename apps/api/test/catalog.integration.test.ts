import { auditEvents, productVariants, redirects } from '@repo/db';
import {
    type AttributeAdminResponse,
    type CategoryAdminResponse,
    categoryAdminResponseSchema,
    categoryPublicListResponseSchema,
    type FinishAdminResponse,
    finishPublicListResponseSchema,
    type LineAdminResponse,
    linePublicListResponseSchema,
    type MediaUploadTicket,
    type ProductAdminResponse,
    type ProductPublicListResponse,
    type ProductPublicResponse,
    productAdminListResponseSchema,
    productAdminResponseSchema,
    productPublicListResponseSchema,
    productPublicResponseSchema
} from '@repo/schemas';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPanel, createTestApi, type Panel, PNG, type TestApi } from './support.ts';

let api: TestApi;
let panel: Panel;
let editor: Panel;
let count = 0;

beforeAll(async () => {
    api = await createTestApi();
    panel = createPanel({ api, cookie: (await api.createUser('admin')).cookie });
    editor = createPanel({ api, cookie: (await api.createUser('user')).cookie });
});
afterAll(async () => api.drop());

const unique = (name: string) => {
    count += 1;
    return `${name}-${count}`;
};
const site = async (path: string) => api.request(`/api/v1/sites${path}`);
const read = async <T>(path: string) => (await (await site(path)).json()) as T;

const addCategory = async (values: object = {}, isPublished = true) => {
    const slug = unique('categoria');
    const category = await panel<CategoryAdminResponse>('POST', '/categories', {
        site: 'institutional',
        name: slug,
        slug,
        ...values
    });
    if (isPublished) await panel('POST', `/categories/${category.id}/publish`);
    return category;
};
const addLine = async () => {
    const slug = unique('linea');
    const line = await panel<LineAdminResponse>('POST', '/lines', { name: slug, slug });
    await panel('POST', `/lines/${line.id}/publish`);
    return line;
};
const addFinish = async (kind: 'structure' | 'fabric') => {
    const slug = unique('color');
    const body = { kind, name: slug, slug };
    const finish = await panel<FinishAdminResponse>('POST', '/finishes', body);
    await panel('POST', `/finishes/${finish.id}/publish`);
    return finish;
};
const addImage = async () => {
    const { media, upload } = await panel<MediaUploadTicket>('POST', '/media/uploads', {
        kind: 'image',
        originalName: 'foto.png',
        mimeType: 'image/png',
        byteSize: PNG.length,
        altText: 'Foto de prueba'
    });
    await api.app.request(upload.url, { method: 'PUT', body: new Uint8Array(PNG) });
    await panel('POST', `/media/${media.id}/confirm`);
    return media.id;
};
const addProduct = async ({
    categoryIds = [],
    isPublished = true,
    ...values
}: {
    categoryIds?: string[];
    isPublished?: boolean;
    showsPrice?: boolean;
} = {}) => {
    const slug = unique('producto');
    const { id } = await panel<ProductAdminResponse>('POST', '/products', {
        name: slug,
        ...values
    });
    const publication = { site: 'institutional', slug, categoryIds };
    await panel('POST', `/products/${id}/publications`, publication);
    if (isPublished) await panel('POST', `/products/${id}/publications/institutional/publish`);
    return { id, slug };
};

describe('categories', () => {
    it('filters lines and colors by the site where they apply', async () => {
        const [slug, other] = [unique('linea'), unique('linea')];
        await panel('POST', '/lines', { name: slug, slug, sites: ['design'] });
        await panel('POST', '/lines', { name: other, slug: other });
        const color = { kind: 'structure', name: slug, slug, sites: ['institutional'] };
        await panel('POST', '/finishes', color);
        const names = async (path: string) =>
            (await panel<{ items: { name: string }[] }>('GET', path)).items.map(({ name }) => name);

        expect(await names(`/lines?site=design&q=${slug}`)).toEqual([slug]);
        expect(await names(`/lines?site=institutional&q=${slug}`)).toEqual([]);
        expect(await names(`/lines?site=institutional&q=${other}`)).toEqual([other]);
        expect(await names(`/finishes?site=design&q=${slug}`)).toEqual([]);
        await panel('POST', '/finishes', { ...color, slug: other, sites: [] }, 400);
    });

    it('are visible only while published, and hidden with their parent', async () => {
        const parent = await addCategory();
        const child = await addCategory({ parentId: parent.id });
        const draft = await addCategory({}, false);
        const visible = async () => {
            const { items } = categoryPublicListResponseSchema.parse(
                await read('/institutional/categories')
            );
            return [parent, child, draft].map(({ id }) => items.some((item) => item.id === id));
        };

        const before = await visible();
        await panel('POST', `/categories/${parent.id}/archive`);
        const after = await visible();

        expect(before).toEqual([true, true, false]);
        expect(after).toEqual([false, false, false]);
    });

    it('have two levels of the same site', async () => {
        const parent = await addCategory();
        const child = await addCategory({ parentId: parent.id });
        const other = await addCategory({ site: 'design' });
        const body = { site: 'institutional', name: 'X', slug: unique('x') };

        await panel('POST', '/categories', { ...body, parentId: child.id }, 400);
        await panel('POST', '/categories', { ...body, parentId: other.id }, 400);
        await panel('PATCH', `/categories/${parent.id}`, { parentId: parent.id }, 400);
        const second = await addCategory();
        await panel('PATCH', `/categories/${parent.id}`, { parentId: second.id }, 400);
    });

    it('go to the trash, come back hidden and only an administrator removes them', async () => {
        const category = await addCategory();
        const path = `/categories/${category.id}`;

        await editor('DELETE', path);
        await editor('PATCH', path, { name: 'X' }, 404);
        await editor('POST', `${path}/restore`, undefined, 403);
        await editor('POST', `${path}/purge`, undefined, 403);
        const trash = await panel<{ items: { id: string }[] }>('GET', '/categories?deleted=true');
        const restored = await panel<object>('POST', `${path}/restore`);
        await panel('POST', `${path}/purge`, undefined, 404);
        await panel('DELETE', path);
        await panel('POST', `${path}/purge`);
        await panel('GET', path, undefined, 404);

        expect(trash.items.map((item) => item.id)).toContain(category.id);
        expect(categoryAdminResponseSchema.parse(restored)).toMatchObject({
            status: 'archived',
            deletedAt: null
        });
    });

    it('keep the order chosen in the panel', async () => {
        const [first, second] = [await addCategory(), await addCategory()];

        await panel('POST', '/categories/reorder', { ids: [second.id, first.id] });

        const { items } = await read<{ items: { id: string }[] }>('/institutional/categories');
        const ids = items.map((item) => item.id);
        expect(ids.indexOf(second.id)).toBeLessThan(ids.indexOf(first.id));
        const unknown = '00000000-0000-4000-8000-000000000000';
        await panel('POST', '/categories/reorder', { ids: [unknown] }, 409);
    });

    it('are listed in the panel with their children behind, and the new ones at the end', async () => {
        const [first, second] = [await addCategory(), await addCategory()];
        const [one, two] = [
            await addCategory({ parentId: first.id }),
            await addCategory({ parentId: first.id })
        ];
        const listed = async () => {
            const { items } = await panel<{ items: { id: string }[] }>(
                'GET',
                '/categories?site=institutional&pageSize=100'
            );
            const own = [first, second, one, two].map(({ id }) => id);
            return items.map(({ id }) => id).filter((id) => own.includes(id));
        };

        const before = await listed();
        await panel('POST', '/categories/reorder', { ids: [second.id, first.id] });
        await panel('POST', '/categories/reorder', { ids: [two.id, one.id] });

        expect(before).toEqual([first.id, one.id, two.id, second.id]);
        expect(await listed()).toEqual([second.id, first.id, two.id, one.id]);
    });

    it('answer 409 when the address is taken, without details of the database', async () => {
        const { slug } = await addCategory();
        const body = { site: 'institutional', name: 'X', slug };

        const error = await panel<object>('POST', '/categories', body, 409);

        expect(JSON.stringify(error)).not.toMatch(/constraint|insert/i);
    });
});

describe('page addresses', () => {
    const saved = async () => {
        const rows = await api.db.select().from(redirects);
        return new Map(rows.map((row) => [row.fromPath, row.toPath]));
    };

    it('leave one redirect per change, without chains nor loops', async () => {
        const { id, slug } = await addProduct();
        const rename = (next: string) =>
            panel('PATCH', `/products/${id}/publications/institutional`, { slug: next });
        const [second, third] = [unique('b'), unique('c')];

        await rename(second);
        await rename(third);
        const moved = await saved();
        await rename(slug);
        const back = await saved();

        expect(moved.get(`/productos/${slug}/`)).toBe(`/productos/${third}/`);
        expect(moved.get(`/productos/${second}/`)).toBe(`/productos/${third}/`);
        expect(back.has(`/productos/${slug}/`)).toBe(false);
        expect(back.get(`/productos/${second}/`)).toBe(`/productos/${slug}/`);
        expect(back.get(`/productos/${third}/`)).toBe(`/productos/${slug}/`);
    });

    it('leave no redirect while the page was never public', async () => {
        const { id, slug } = await addProduct({ isPublished: false });
        const body = { slug: unique('nuevo') };

        await panel('PATCH', `/products/${id}/publications/institutional`, body);

        expect((await saved()).has(`/productos/${slug}/`)).toBe(false);
    });

    it('leave a redirect after the page went through the trash', async () => {
        const { id, slug } = await addCategory();
        const next = unique('renombrada');

        await panel('DELETE', `/categories/${id}`);
        await panel('POST', `/categories/${id}/restore`);
        await panel('PATCH', `/categories/${id}`, { slug: next });

        expect((await saved()).get(`/catalogo/${slug}/`)).toBe(`/catalogo/${next}/`);
    });

    it('are recovered from an old redirect by the page that is published there', async () => {
        const { id, slug } = await addProduct();
        const body = { slug: unique('mudado') };
        await panel('PATCH', `/products/${id}/publications/institutional`, body);

        const other = await panel<ProductAdminResponse>('POST', '/products', { name: 'Otro' });
        const publication = { site: 'institutional', slug, categoryIds: [] };
        await panel('POST', `/products/${other.id}/publications`, publication);
        const before = await saved();
        await panel('POST', `/products/${other.id}/publications/institutional/publish`);

        expect(before.has(`/productos/${slug}/`)).toBe(true);
        expect((await saved()).has(`/productos/${slug}/`)).toBe(false);
    });
});

describe('attributes', () => {
    it('and their options keep the order chosen in the panel', async () => {
        const add = (name: string) =>
            panel<AttributeAdminResponse>('POST', '/attributes', {
                key: unique('atributo'),
                name,
                type: 'option'
            });
        const [first, second] = [await add('Uno'), await add('Dos')];
        const options = `/attributes/${first.id}/options`;
        await panel('POST', options, { name: 'Zeta', slug: 'zeta' });
        const added = await panel<AttributeAdminResponse>('POST', options, {
            name: 'Alfa',
            slug: 'alfa'
        });
        const listed = async () => {
            const { items } = await panel<{ items: AttributeAdminResponse[] }>(
                'GET',
                '/attributes'
            );
            return items.map(({ id }) => id);
        };
        const before = await listed();

        const ids = added.options.map(({ id }) => id);
        const sorted = await panel<AttributeAdminResponse>('POST', `${options}/reorder`, {
            ids: ids.toReversed()
        });
        await editor('POST', '/attributes/reorder', { ids: before.toReversed() });

        expect(before.indexOf(first.id)).toBeLessThan(before.indexOf(second.id));
        expect(added.options.map(({ name }) => name)).toEqual(['Zeta', 'Alfa']);
        expect(sorted.options.map(({ name }) => name)).toEqual(['Alfa', 'Zeta']);
        expect(await listed()).toEqual(before.toReversed());
        await panel('POST', '/attributes/reorder', { ids: [first.id] }, 409);
        await panel('POST', `${options}/reorder`, { ids: ids.slice(1) }, 409);
        const seller = createPanel({ api, cookie: (await api.createUser('comercial')).cookie });
        await seller('POST', '/attributes/reorder', { ids: before }, 403);
        await seller('POST', `${options}/reorder`, { ids }, 403);
    });

    it('have a unit only when they are numbers', async () => {
        const body = { key: unique('medida'), name: 'Medida', unit: 'cm' };

        await panel('POST', '/attributes', { ...body, type: 'boolean' }, 400);
        const number = await panel<AttributeAdminResponse>('POST', '/attributes', {
            ...body,
            type: 'number'
        });
        const other = await panel<AttributeAdminResponse>('POST', '/attributes', {
            key: unique('atributo'),
            name: 'Otro',
            type: 'boolean'
        });
        await panel('PATCH', `/attributes/${other.id}`, { unit: 'cm' }, 400);

        expect(number.unit).toBe('cm');
    });
});

describe('products', () => {
    it('are managed completely and published in one site', async () => {
        const [category, line, structure, fabric] = [
            await addCategory(),
            await addLine(),
            await addFinish('structure'),
            await addFinish('fabric')
        ];
        const { id, slug } = await addProduct({ categoryIds: [category.id], showsPrice: true });
        const base = `/products/${id}`;
        const attribute = await panel<AttributeAdminResponse>('POST', '/attributes', {
            key: unique('apertura'),
            name: 'Apertura',
            type: 'option',
            isFilterable: true
        });
        const withOption = await panel<AttributeAdminResponse>(
            'POST',
            `/attributes/${attribute.id}/options`,
            { name: 'Corrediza', slug: 'corrediza' }
        );
        const optionId = withOption.options[0]?.id;

        const { lines } = await panel<ProductAdminResponse>('POST', `${base}/lines`, {
            lineId: line.id
        });
        const productLineId = lines[0]?.id ?? null;
        await panel('POST', `${base}/models`, {
            code: '4000-A',
            name: 'Modelo',
            measures: [{ kind: 'range', label: 'Ancho', min: 1, max: 2, unit: 'm' }]
        });
        await panel('PUT', `${base}/finishes`, {
            finishes: [{ finishId: structure.id, productLineId }]
        });
        await panel('PUT', `${base}/attributes`, {
            values: [{ type: 'option', attributeId: attribute.id, optionIds: [optionId] }]
        });
        const edited = await panel<object>('POST', `${base}/variants`, {
            availability: 'available',
            productLineId,
            finishIds: [structure.id, fabric.id],
            priceAmount: 5000,
            currency: 'ARS'
        });
        const page = await read(`/institutional/products/${slug}`);

        expect(productAdminResponseSchema.parse(edited).variants[0]?.finishIds).toHaveLength(2);
        expect(productPublicResponseSchema.parse(page)).toMatchObject({
            slug,
            categories: [{ id: category.id }],
            lines: [{ id: line.id }],
            models: [{ code: '4000-A' }],
            finishes: [{ lineId: line.id, finish: { id: structure.id } }],
            attributes: [{ name: 'Apertura', values: ['Corrediza'] }],
            variants: [{ price: { amount: 5000, currency: 'ARS' }, lineId: line.id }]
        });
        expect((await site(`/design/products/${slug}`)).status).toBe(404);
        const list = await panel<object>('GET', `/products?site=institutional&lineId=${line.id}`);
        expect(productAdminListResponseSchema.parse(list).total).toBe(1);

        await panel('DELETE', `${base}/lines/${productLineId}`, undefined, 409);
        const lineList = await read('/institutional/lines');
        const finishList = await read('/institutional/finishes');
        expect(
            linePublicListResponseSchema.parse(lineList).items.some((item) => item.id === line.id)
        ).toBe(true);
        expect(
            finishPublicListResponseSchema
                .parse(finishList)
                .items.some((item) => item.id === structure.id)
        ).toBe(true);
        expect((await read<{ items: unknown[] }>('/design/lines')).items).toEqual([]);

        // Hiding the line hides everything that depends on it.
        await panel('POST', `/lines/${line.id}/archive`);
        expect(await read(`/institutional/products/${slug}`)).toMatchObject({
            lines: [],
            finishes: [],
            variants: []
        });
    });

    it('do not leak photos nor finishes of a hidden line in lists', async () => {
        const { id, slug } = await addProduct();
        const [line, finish] = [await addLine(), await addFinish('structure')];
        const [mediaId, second] = [await addImage(), await addImage()];
        const { lines } = await panel<ProductAdminResponse>('POST', `/products/${id}/lines`, {
            lineId: line.id
        });
        const productLineId = lines[0]?.id;
        await panel('PUT', `/products/${id}/media`, {
            media: [
                { mediaId, role: 'gallery', productLineId },
                // The same photo again is not another view of the product.
                { mediaId, role: 'gallery', productLineId: null },
                { mediaId: second, role: 'gallery', productLineId }
            ]
        });
        await panel('PUT', `/products/${id}/finishes`, {
            finishes: [{ finishId: finish.id, productLineId }]
        });
        const look = async () => {
            const byFinish = await read<ProductPublicListResponse>(
                `/institutional/products?finish=${finish.slug}`
            );
            const byName = await read<ProductPublicListResponse>(
                `/institutional/products?q=${slug}`
            );
            const byKind = await read<ProductPublicListResponse>(
                `/institutional/products?q=${slug}&structure=${finish.slug}`
            );
            const offered = await read<{ items: { id: string }[] }>('/institutional/finishes');
            return {
                found: byFinish.total,
                foundByKind: byKind.total,
                facets: byName.facets.map(({ key }) => key),
                photos: [byName.items[0]?.cover?.id, byName.items[0]?.alternateCover?.id],
                isOffered: offered.items.some((item) => item.id === finish.id)
            };
        };

        const before = await look();
        await panel('POST', `/lines/${line.id}/archive`);
        const after = await look();

        expect(before).toEqual({
            found: 1,
            foundByKind: 1,
            facets: ['line', 'structure'],
            photos: [mediaId, second],
            isOffered: true
        });
        expect(after).toEqual({
            found: 0,
            foundByKind: 0,
            facets: [],
            photos: [mediaId, undefined],
            isOffered: false
        });
    });

    it('do not show the photo of a hidden variant as cover', async () => {
        const { id, slug } = await addProduct();
        const [finish, mediaId] = [await addFinish('fabric'), await addImage()];
        const { variants } = await panel<ProductAdminResponse>('POST', `/products/${id}/variants`, {
            availability: 'available',
            finishIds: [finish.id]
        });
        await panel('PUT', `/products/${id}/media`, {
            media: [{ mediaId, role: 'gallery', variantId: variants[0]?.id }]
        });
        const cover = async () =>
            (await read<ProductPublicListResponse>(`/institutional/products?q=${slug}`)).items[0]
                ?.cover;

        const before = await cover();
        await panel('POST', `/finishes/${finish.id}/archive`);

        expect(before?.id).toBe(mediaId);
        expect(await cover()).toBeNull();
    });

    it('can be related to each other at the same time', async () => {
        for (let round = 0; round < 5; round += 1) {
            const [a, b] = [await addProduct(), await addProduct()];
            const relate = (from: string, to: string) =>
                panel('PUT', `/products/${from}/relations`, {
                    relations: [{ relatedProductId: to, kind: 'recommended' }]
                });

            await Promise.all([relate(a.id, b.id), relate(b.id, a.id)]);
        }
    });

    it('keep a finish that went to the trash, without accepting it as new', async () => {
        const [own, other] = [await addProduct(), await addProduct()];
        const finish = await addFinish('structure');
        const body = { finishes: [{ finishId: finish.id, productLineId: null }] };
        await panel('PUT', `/products/${own.id}/finishes`, body);

        await panel('DELETE', `/finishes/${finish.id}`);

        await panel('PUT', `/products/${own.id}/finishes`, body);
        await panel('PUT', `/products/${other.id}/finishes`, body, 400);
    });

    it('keep a related product that went to the trash, without accepting it as new', async () => {
        const [own, other, related] = [await addProduct(), await addProduct(), await addProduct()];
        const body = { relations: [{ relatedProductId: related.id, kind: 'recommended' }] };
        await panel('PUT', `/products/${own.id}/relations`, body);

        await panel('DELETE', `/products/${related.id}`);

        await panel('PUT', `/products/${own.id}/relations`, body);
        await panel('PUT', `/products/${other.id}/relations`, body, 400);
    });

    it('keep the order of their lines, models and variants, with the new ones at the end', async () => {
        const { id } = await addProduct();
        const add = (part: string, body: object) =>
            panel<ProductAdminResponse>('POST', `/products/${id}/${part}`, body);
        for (const name of ['Uno', 'Dos', 'Tres']) {
            await add('models', { name });
            await add('variants', { name, availability: 'consult_only', finishIds: [] });
            await add('lines', { lineId: (await addLine()).id });
        }
        const seller = createPanel({ api, cookie: (await api.createUser('comercial')).cookie });

        for (const part of ['lines', 'models', 'variants'] as const) {
            const before = await panel<ProductAdminResponse>('GET', `/products/${id}`);
            const ids = before[part].map((row) => row.id);
            const reversed = ids.toReversed();
            const after = await add(`${part}/reorder`, { ids: reversed });
            await panel('POST', `/products/${id}/${part}/reorder`, { ids: ids.slice(1) }, 409);
            await seller('POST', `/products/${id}/${part}/reorder`, { ids }, 403);

            expect(before[part].map((row) => row.position)).toEqual([0, 1, 2]);
            expect(after[part].map((row) => row.id)).toEqual(reversed);
        }
        const { models } = await add('models', { name: 'Cuatro' });
        expect(models.map(({ name }) => name)).toEqual(['Tres', 'Dos', 'Uno', 'Cuatro']);
    });

    it('reject texts that the database cannot store', async () => {
        const { id } = await addProduct();

        await panel('PATCH', `/products/${id}`, { description: 'a\u0000b' }, 400);

        expect((await site('/institutional/products?q=%00')).status).toBe(400);
    });

    it('hide the prices unless the product shows them', async () => {
        const { id, slug } = await addProduct();
        const variant = {
            availability: 'available',
            finishIds: [],
            priceAmount: 5000,
            currency: 'ARS',
            taxIncluded: true
        };
        await panel('POST', `/products/${id}/variants`, variant);
        const read1 = () => read<ProductPublicResponse>(`/institutional/products/${slug}`);

        const hidden = await read1();
        await panel('PATCH', `/products/${id}`, { showsPrice: true });
        const shown = await read1();

        expect(JSON.stringify(hidden)).not.toContain('5000');
        expect(hidden.variants[0]).toMatchObject({ price: null, taxIncluded: null });
        expect(shown.variants[0]?.price).toEqual({ amount: 5000, currency: 'ARS' });
    });

    it('do not accept parts of another product', async () => {
        const [own, other] = [await addProduct(), await addProduct()];
        const line = await addLine();
        const detail = await panel<ProductAdminResponse>('POST', `/products/${other.id}/lines`, {
            lineId: line.id
        });
        const productLineId = detail.lines[0]?.id;
        const finish = await addFinish('structure');

        await panel(
            'POST',
            `/products/${own.id}/variants`,
            { availability: 'available', finishIds: [], productLineId },
            400
        );
        await panel(
            'PUT',
            `/products/${own.id}/finishes`,
            { finishes: [{ finishId: finish.id, productLineId }] },
            400
        );
        await panel('PATCH', `/products/${own.id}/lines/${productLineId}`, { position: 1 }, 404);
        await panel('DELETE', `/products/${own.id}/lines/${productLineId}`, undefined, 404);
        expect(
            await api.db.select().from(productVariants).where(eq(productVariants.productId, own.id))
        ).toHaveLength(0);
    });

    it('disappear from the site in the trash and come back hidden', async () => {
        const { id, slug } = await addProduct();
        const status = async () => (await site(`/institutional/products/${slug}`)).status;

        await editor('DELETE', `/products/${id}`);
        const inTrash = await status();
        await editor('PATCH', `/products/${id}`, { name: 'X' }, 404);
        await editor('POST', `/products/${id}/restore`, undefined, 403);
        const restored = await panel<ProductAdminResponse>('POST', `/products/${id}/restore`);

        expect([inTrash, await status()]).toEqual([404, 404]);
        expect(restored.publications[0]?.status).toBe('archived');

        await panel('DELETE', `/products/${id}`);
        await panel('POST', `/products/${id}/purge`);
        await panel('GET', `/products/${id}`, undefined, 404);
    });

    it('record who changed what', async () => {
        const { id } = await addProduct();
        await editor('PATCH', `/products/${id}`, { description: 'Texto' });

        const events = await api.db.select().from(auditEvents).where(eq(auditEvents.entityId, id));

        expect(events.find((event) => event.action === 'update')?.changes).toEqual({
            description: { from: null, to: 'Texto' }
        });
    });

    it('cannot be changed by a seller', async () => {
        const { id } = await addProduct();
        const seller = createPanel({ api, cookie: (await api.createUser('comercial')).cookie });

        await seller('GET', `/products/${id}`);
        await seller('PATCH', `/products/${id}`, { name: 'X' }, 403);
        await seller('POST', `/products/${id}/publications/institutional/archive`, undefined, 403);
    });
});

describe('product search', () => {
    it('combines filters and counts each option ignoring its own filter', async () => {
        const parent = await addCategory();
        const child = await addCategory({ parentId: parent.id });
        const key = unique('vidrio');
        const attribute = await panel<AttributeAdminResponse>('POST', '/attributes', {
            key,
            name: 'Vidrio doble',
            type: 'boolean',
            isFilterable: true
        });
        const products = [
            await addProduct({ categoryIds: [child.id] }),
            await addProduct({ categoryIds: [child.id, parent.id] }),
            await addProduct({ categoryIds: [parent.id] })
        ];
        for (const [index, { id }] of products.entries()) {
            await panel('PUT', `/products/${id}/attributes`, {
                values: [{ type: 'boolean', attributeId: attribute.id, value: index === 0 }]
            });
        }
        const search = (query: string) =>
            read<ProductPublicListResponse>(
                `/institutional/products?category=${parent.slug}${query}`
            );

        const all = productPublicListResponseSchema.parse(await search('&pageSize=2'));
        const filtered = await search(`&attr.${key}=true`);
        const both = await search(`&attr.${key}=true&attr.${key}=false`);
        const categories = await read<{ items: { id: string; productCount: number }[] }>(
            '/institutional/categories'
        );

        expect([all.total, all.items.length]).toEqual([3, 2]);
        expect(filtered.items.map((item) => item.id)).toEqual([products[0]?.id]);
        expect(filtered.facets.find((facet) => facet.key === `attr.${key}`)?.values).toEqual([
            { value: 'true', name: 'Sí', count: 1 },
            { value: 'false', name: 'No', count: 2 }
        ]);
        expect(both.total).toBe(3);
        expect(categories.items.find((item) => item.id === parent.id)?.productCount).toBe(3);
        expect((await site('/institutional/products?attr.inventado=x')).status).toBe(400);
    });

    it('filters by several lines and by the finishes of each kind', async () => {
        const category = await addCategory();
        const [first, second] = [await addLine(), await addLine()];
        const [steel, cloth] = [await addFinish('structure'), await addFinish('fabric')];
        const [one, two, three] = [
            await addProduct({ categoryIds: [category.id] }),
            await addProduct({ categoryIds: [category.id] }),
            await addProduct({ categoryIds: [category.id] })
        ];
        for (const [product, line] of [
            [one, first],
            [two, second]
        ] as const) {
            await panel('POST', `/products/${product.id}/lines`, { lineId: line.id });
        }
        for (const [product, finishIds] of [
            [one, [steel.id, cloth.id]],
            [three, [steel.id]]
        ] as const) {
            await panel('PUT', `/products/${product.id}/finishes`, {
                finishes: finishIds.map((finishId) => ({ finishId, productLineId: null }))
            });
        }
        const search = (query: string) =>
            read<ProductPublicListResponse>(
                `/institutional/products?category=${category.slug}${query}`
            );

        const all = await search('');
        const both = await search(`&line=${first.slug}&line=${second.slug}`);
        const withSteel = await search(`&structure=${steel.slug}`);
        const otherKind = await search(`&fabric=${steel.slug}`);

        expect(all.facets.map(({ key, name, total }) => [key, name, total])).toEqual([
            ['line', 'Línea', 2],
            ['structure', 'Estructura', 2],
            ['fabric', 'Tela', 1]
        ]);
        expect(both.total).toBe(2);
        expect(withSteel.items.map(({ id }) => id).sort()).toEqual([one.id, three.id].sort());
        expect(withSteel.facets.find(({ key }) => key === 'fabric')?.values).toEqual([
            { value: cloth.slug, name: expect.any(String), count: 1 }
        ]);
        expect(otherKind.total).toBe(0);
    });

    it('treats the wildcards of a search as plain text', async () => {
        const { id } = await addProduct();
        await panel('PATCH', `/products/${id}`, { name: 'Descuento 100% real' });

        const found = await read<{ total: number }>('/institutional/products?q=100%25');
        const none = await read<{ total: number }>('/institutional/products?q=1%25r');

        expect([found.total, none.total]).toEqual([1, 0]);
    });
});

describe('previews', () => {
    it('show one draft with a signed link', async () => {
        const [draft, other] = [
            await addProduct({ isPublished: false }),
            await addProduct({ isPublished: false })
        ];
        const body = { site: 'institutional', entity: 'product', id: draft.id };

        const { token } = await editor<{ token: string }>('POST', '/previews', body);
        const page = await api.request(`/api/v1/previews/product/${token}`);
        const [payload = '', signature] = token.split('.');
        const forged = Buffer.from(
            Buffer.from(payload, 'base64url').toString().replace(draft.id, other.id)
        ).toString('base64url');
        const altered = await api.request(`/api/v1/previews/product/${forged}.${signature}`);

        expect(page.headers.get('cache-control')).toBe('no-store');
        expect(page.headers.get('x-robots-tag')).toBe('noindex');
        expect(productPublicResponseSchema.parse(await page.json()).id).toBe(draft.id);
        expect(altered.status).toBe(404);
        expect((await site(`/institutional/products/${draft.slug}`)).status).toBe(404);
    });
});
