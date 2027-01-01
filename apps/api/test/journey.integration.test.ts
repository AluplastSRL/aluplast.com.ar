import { randomUUID } from 'node:crypto';
import type {
    LineAdminResponse,
    MediaUploadTicket,
    OrderAdminDetail,
    OrderListResponse,
    ProductAdminResponse,
    ProductPublicListResponse,
    ProductPublicResponse,
    UserRole
} from '@repo/schemas';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createFirstAdmin } from '../src/auth/first-admin.ts';
import { createPanel, createTestApi, PASSWORD, PNG, readCookies, type TestApi } from './support.ts';

let api: TestApi;

beforeAll(async () => {
    api = await createTestApi();
});
afterAll(async () => api.drop());

/** The whole backend as people use it, from an empty database and only through HTTP. */
it('goes from the first administrator to a closed order', async () => {
    const signIn = async (email: string) => {
        const response = await api.signIn(email);
        expect(response.status).toBe(200);
        return createPanel({ api, cookie: readCookies(response) });
    };
    const read = async <T>(path: string): Promise<T> =>
        (await (await api.request(`/api/v1/sites/institutional${path}`)).json()) as T;

    // Access: the administrator invites an editor and a seller, who choose their passwords.
    const { services } = api;
    const email = 'admin@example.com';
    await createFirstAdmin({ services, name: 'Administración', email, password: PASSWORD });
    const admin = await signIn(email);
    const invite = async (role: UserRole) => {
        const address = `${role}@example.com`;
        const body = { name: `Prueba ${role}`, email: address, role };
        const { invitationUrl } = await admin<{ invitationUrl: string }>('POST', '/users', body);
        const token = new URLSearchParams(new URL(invitationUrl).hash.slice(1)).get('token');
        const chosen = await api.request('/api/auth/reset-password', {
            method: 'POST',
            body: { token, newPassword: PASSWORD }
        });
        expect(chosen.status).toBe(200);
        return signIn(address);
    };
    const [editor, seller] = [await invite('user'), await invite('comercial')];

    // Catalog: the editor loads a product with its photo, line, variant and price.
    const { media, upload } = await editor<MediaUploadTicket>('POST', '/media/uploads', {
        kind: 'image',
        originalName: 'foto.png',
        mimeType: 'image/png',
        byteSize: PNG.length,
        altText: 'Foto de prueba'
    });
    await api.app.request(upload.url, { method: 'PUT', body: new Uint8Array(PNG) });
    await editor('POST', `/media/${media.id}/confirm`);
    const site = 'institutional';
    const category = await editor<{ id: string }>('POST', '/categories', {
        site,
        name: 'Categoría ficticia',
        slug: 'categoria-ficticia'
    });
    await editor('POST', `/categories/${category.id}/publish`);
    const line = await editor<LineAdminResponse>('POST', '/lines', {
        name: 'Línea ficticia',
        slug: 'linea-ficticia'
    });
    await editor('POST', `/lines/${line.id}/publish`);
    const { id } = await editor<ProductAdminResponse>('POST', '/products', {
        name: 'Producto ficticio',
        showsPrice: true
    });
    const path = `/products/${id}`;
    await editor('POST', `${path}/publications`, {
        site,
        slug: 'producto-ficticio',
        categoryIds: [category.id]
    });
    const withLine = await editor<ProductAdminResponse>('POST', `${path}/lines`, {
        lineId: line.id
    });
    await editor('POST', `${path}/variants`, {
        productLineId: withLine.lines[0]?.id,
        availability: 'available',
        finishIds: [],
        priceAmount: 200_000,
        currency: 'ARS'
    });
    await editor('PUT', `${path}/media`, {
        media: [{ mediaId: media.id, role: 'gallery', productLineId: null, variantId: null }]
    });
    expect((await read<ProductPublicListResponse>('/products')).total).toBe(0);
    await editor('POST', `${path}/publications/institutional/publish`);

    // Site: a visitor finds it, opens it and sends an order.
    const list = await read<ProductPublicListResponse>('/products?category=categoria-ficticia');
    expect(list.items[0]).toMatchObject({
        cover: { id: media.id },
        priceFrom: { amount: 200_000, currency: 'ARS' }
    });
    const page = await read<ProductPublicResponse>(`/products/${list.items[0]?.slug}`);
    const sent = await api.request('/api/v1/orders', {
        method: 'POST',
        headers: { origin: api.config.siteUrls.institutional },
        body: {
            site,
            idempotencyKey: randomUUID(),
            customer: {
                name: 'Persona Ficticia',
                email: 'persona@example.com',
                phone: '+54 11 5555 0000',
                locality: 'Localidad',
                type: 'individual'
            },
            items: [{ productId: page.id, variantId: page.variants[0]?.id, quantity: 2 }]
        }
    });
    const { reference } = (await sent.json()) as { reference: string };
    expect(sent.status).toBe(200);

    // Follow-up: the seller finds it, takes it and closes it. The editor cannot see it.
    const found = await seller<OrderListResponse>('GET', `/orders?q=${reference}`);
    const order = `/orders/${found.items[0]?.id}`;
    await editor('GET', order, undefined, 403);
    await seller('POST', `${order}/take`);
    await seller('POST', `${order}/notes`, { note: 'Presupuesto enviado' });
    const closed = await seller<OrderAdminDetail>('POST', `${order}/close`, { outcome: 'sale' });

    expect(closed).toMatchObject({
        reference,
        status: 'closed',
        outcome: 'sale',
        referenceTotals: [{ amount: 400_000, currency: 'ARS' }]
    });
    expect(closed.items[0]?.snapshot).toMatchObject({
        productName: 'Producto ficticio',
        lineName: 'Línea ficticia'
    });
    const mails = await admin<{ total: number }>('GET', '/email-outbox?status=pending');
    expect(mails.total).toBe(2);
});
