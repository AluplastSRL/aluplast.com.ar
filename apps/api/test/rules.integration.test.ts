import { randomUUID } from 'node:crypto';
import { orders } from '@repo/db';
import type {
    AttributeAdminResponse,
    CategoryAdminResponse,
    MediaListResponse,
    MediaUploadTicket,
    ProductAdminResponse
} from '@repo/schemas';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPanel, createTestApi, type Panel, PNG, type TestApi } from './support.ts';

/** What the API refuses to do because it would break other data. */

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
const add = async (path: string, body: object = {}) => {
    const slug = unique('prueba');
    return panel<{ id: string }>('POST', path, { name: slug, slug, ...body });
};
const addCategory = (body: object = {}) => add('/categories', { site: 'institutional', ...body });
const addProduct = async () =>
    panel<ProductAdminResponse>('POST', '/products', { name: unique('producto') });
const addPublication = async (values: object = {}) => {
    const { id } = await addProduct();
    const path = `/products/${id}/publications`;
    const body = { site: 'institutional', slug: unique('producto'), categoryIds: [], ...values };
    await panel('POST', path, body);
    return { id, path: `${path}/institutional` };
};
const addAttribute = (type: 'option' | 'boolean') =>
    panel<AttributeAdminResponse>('POST', '/attributes', {
        key: unique('atributo'),
        name: 'Atributo',
        type
    });
const addOption = async (attributeId: string) => {
    const body = { name: 'Opción', slug: unique('opcion') };
    const { options } = await panel<AttributeAdminResponse>(
        'POST',
        `/attributes/${attributeId}/options`,
        body
    );
    return options.at(-1)?.id ?? '';
};

describe('attributes', () => {
    it('are deleted by an administrator only when no product uses them', async () => {
        const attribute = await addAttribute('option');
        const [used, free] = [await addOption(attribute.id), await addOption(attribute.id)];
        const product = await addProduct();
        const values = `/products/${product.id}/attributes`;
        await panel('PUT', values, {
            values: [{ type: 'option', attributeId: attribute.id, optionIds: [used] }]
        });
        const path = `/attributes/${attribute.id}`;

        await editor('DELETE', path, undefined, 403);
        await editor('DELETE', `${path}/options/${free}`, undefined, 403);
        await panel('DELETE', path, undefined, 409);
        await panel('DELETE', `${path}/options/${used}`, undefined, 409);
        const kept = await panel<AttributeAdminResponse>('DELETE', `${path}/options/${free}`);
        await panel('PUT', values, { values: [] });
        await panel('DELETE', path);

        expect(kept.options.map(({ id }) => id)).toEqual([used]);
        await panel('GET', path, undefined, 404);
    });

    it('do not mix their options', async () => {
        const [first, second, yesNo] = [
            await addAttribute('option'),
            await addAttribute('option'),
            await addAttribute('boolean')
        ];
        const option = await addOption(first.id);
        const own = `/attributes/${first.id}/options/${option}`;
        const foreign = `/attributes/${second.id}/options/${option}`;

        const edited = await editor<AttributeAdminResponse>('PATCH', own, { name: 'Otra' });
        await editor('PATCH', foreign, { name: 'Ajena' }, 404);
        await panel('DELETE', foreign, undefined, 404);
        await editor('POST', `/attributes/${yesNo.id}/options`, { name: 'Sí', slug: 'si' }, 409);

        expect(edited.options).toMatchObject([{ id: option, name: 'Otra' }]);
    });
});

describe('deleting for good', () => {
    /** Tries to delete something used, then releases it and deletes it. */
    const expectProtected = async (path: string, release: () => Promise<unknown>) => {
        await editor('DELETE', path);
        await panel('POST', `${path}/purge`, undefined, 409);
        await panel('POST', `${path}/restore`);
        await release();
        await panel('DELETE', path);
        await panel('POST', `${path}/purge`);
        await panel('GET', path, undefined, 404);
    };

    it('is refused for a category with others inside or with products', async () => {
        const parent = await addCategory();
        const child = await panel<CategoryAdminResponse>('POST', '/categories', {
            site: 'institutional',
            name: 'Hija',
            slug: unique('hija'),
            parentId: parent.id
        });
        const { path } = await addPublication({ categoryIds: [child.id] });

        await expectProtected(`/categories/${parent.id}`, () =>
            panel('PATCH', `/categories/${child.id}`, { parentId: null })
        );
        await expectProtected(`/categories/${child.id}`, () =>
            panel('PATCH', path, { categoryIds: [] })
        );
    });

    it('is refused for a line and a color that a product uses', async () => {
        const [line, finish, product] = [
            await add('/lines'),
            await add('/finishes', { kind: 'structure' }),
            await addProduct()
        ];
        const base = `/products/${product.id}`;
        const { lines } = await panel<ProductAdminResponse>('POST', `${base}/lines`, {
            lineId: line.id
        });
        await panel('PUT', `${base}/finishes`, {
            finishes: [{ finishId: finish.id, productLineId: null }]
        });

        await expectProtected(`/finishes/${finish.id}`, () =>
            panel('PUT', `${base}/finishes`, { finishes: [] })
        );
        await expectProtected(`/lines/${line.id}`, () =>
            panel('DELETE', `${base}/lines/${lines[0]?.id}`)
        );
    });

    it('is refused for a branch with reviews', async () => {
        const branch = await add('/branches', {
            kind: 'showroom',
            locality: 'Local',
            province: 'Provincia'
        });
        const review = await panel<{ id: string }>('POST', '/reviews', {
            source: 'google',
            authorName: 'Prueba',
            rating: 5,
            branchId: branch.id
        });

        await expectProtected(`/branches/${branch.id}`, async () => {
            await panel('DELETE', `/reviews/${review.id}`);
            await panel('POST', `/reviews/${review.id}/purge`);
        });
    });
});

describe('colors of a product', () => {
    it('cannot stop being offered while a variant uses them', async () => {
        const [used, free, line] = [
            await add('/finishes', { kind: 'structure' }),
            await add('/finishes', { kind: 'fabric' }),
            await add('/lines')
        ];
        const { id } = await addProduct();
        const base = `/products/${id}`;
        const { lines } = await panel<ProductAdminResponse>('POST', `${base}/lines`, {
            lineId: line.id
        });
        const productLineId = lines[0]?.id ?? '';
        const offer = (
            finishes: { finishId: string; productLineId: string | null }[],
            status = 200
        ) => panel<ProductAdminResponse>('PUT', `${base}/finishes`, { finishes }, status);
        const inAll = { finishId: used.id, productLineId: null };
        const inLine = { finishId: used.id, productLineId };
        await offer([inAll, { finishId: free.id, productLineId: null }]);
        const { variants } = await panel<ProductAdminResponse>('POST', `${base}/variants`, {
            availability: 'available',
            finishIds: [used.id]
        });
        const variant = `${base}/variants/${variants[0]?.id}`;

        await offer([], 400);
        // The variant has no line, so offering it only in one is not enough.
        await offer([inLine], 400);
        const withoutFree = await offer([inAll]);
        await panel('PATCH', variant, { productLineId });
        await offer([inLine]);
        await offer([], 400);
        await panel('PATCH', variant, { finishIds: [] });
        const empty = await offer([]);

        expect(withoutFree.finishes).toHaveLength(1);
        expect(empty.finishes).toEqual([]);
    });
});

describe('states', () => {
    it('do not let a draft be archived', async () => {
        const line = await add('/lines');
        const { path } = await addPublication();

        await editor('POST', `/lines/${line.id}/archive`, undefined, 409);
        await editor('POST', `${path}/archive`, undefined, 409);
    });

    it('ask to hide a product before taking it out of a site', async () => {
        const { id, path } = await addPublication();
        await panel('POST', `${path}/publish`);

        await panel('DELETE', path, undefined, 409);
        await panel('POST', `${path}/archive`);
        await panel('DELETE', path);

        const product = await panel<ProductAdminResponse>('GET', `/products/${id}`);
        expect(product.publications).toEqual([]);
        await panel('POST', `${path}/publish`, undefined, 404);
    });

    it('do not accept a category of the other site', async () => {
        const category = await addCategory({ site: 'design' });
        const { path } = await addPublication();

        const answer = await panel<{ error: { fields: { path: string }[] } }>(
            'PATCH',
            path,
            { categoryIds: [category.id] },
            400
        );

        expect(answer.error.fields.map((field) => field.path)).toEqual(['categoryIds']);
    });
});

describe('media library', () => {
    const upload = async (originalName: string) => {
        const ticket = await panel<MediaUploadTicket>('POST', '/media/uploads', {
            kind: 'image',
            originalName,
            mimeType: 'image/png',
            byteSize: PNG.length,
            altText: 'Foto de prueba'
        });
        await api.app.request(ticket.upload.url, { method: 'PUT', body: new Uint8Array(PNG) });
        await panel('POST', `/media/${ticket.media.id}/confirm`);
        return ticket.media.id;
    };

    it('lists, describes and brings back what went to the trash', async () => {
        const id = await upload('fachada.png');
        await upload('otra.png');
        const path = `/media/${id}`;
        const list = async (query: string) => {
            const { items } = await editor<MediaListResponse>('GET', `/media?${query}`);
            return items.map((item) => item.id);
        };

        const found = await list('q=fachada&kind=image');
        const videos = await list('kind=video');
        await editor('PATCH', path, { altText: 'Frente de una casa' });
        await editor('DELETE', path);
        await editor('PATCH', path, { altText: 'X' }, 404);
        await editor('POST', `${path}/restore`, undefined, 403);
        const trash = [await list('q=fachada'), await list('deleted=true')];
        await panel('POST', `${path}/restore`);
        await panel('POST', `${path}/restore`, undefined, 404);

        expect(found).toEqual([id]);
        expect(videos).toEqual([]);
        expect(trash).toEqual([[], [id]]);
        expect(await panel('GET', path)).toMatchObject({
            altText: 'Frente de una casa',
            deletedAt: null
        });
    });
});

describe('order files', () => {
    it('ask for a shorter range instead of leaving orders out', async () => {
        const now = Date.now();
        const rows = Array.from({ length: 1001 }, (_, index) => ({
            reference: `PRUEBA-${index}`,
            site: 'design' as const,
            customerName: 'Persona Ficticia',
            customerEmail: 'persona@example.com',
            customerPhone: '+54 11 5555 0000',
            customerLocality: 'Localidad',
            customerType: 'individual' as const,
            idempotencyKey: randomUUID(),
            payloadHash: 'x',
            createdAt: new Date(now - index * 60_000).toISOString()
        }));
        await api.db.insert(orders).values(rows);
        const { cookie } = await api.createUser('comercial');
        const get = (path: string) => api.request(`/api/v1/admin/orders/${path}`, { cookie });
        const from = encodeURIComponent(rows[999]?.createdAt ?? '');

        const whole = await get('export-pdf');
        const shorter = await get(`export-pdf?from=${from}`);
        const csv = await get('export');

        expect(whole.status).toBe(400);
        expect(await whole.json()).toMatchObject({ error: { fields: [{ path: 'from' }] } });
        expect(shorter.status).toBe(200);
        expect((await csv.text()).trim().split('\r\n')).toHaveLength(1002);
    });
});
