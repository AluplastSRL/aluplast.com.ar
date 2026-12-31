import {
    type AuditEntity,
    type AuditEventResponse,
    auditListResponseSchema,
    type ProductAdminResponse
} from '@repo/schemas';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPanel, createTestApi, type Panel, type TestApi } from './support.ts';

let api: TestApi;
let admin: Panel;
let categoryId: string;

beforeAll(async () => {
    api = await createTestApi();
    admin = createPanel({ api, cookie: (await api.createUser('admin')).cookie });
    const category = { site: 'design', name: 'Muebles', slug: 'muebles' };
    categoryId = (await admin<{ id: string }>('POST', '/categories', category)).id;
});
afterAll(async () => api.drop());

/** Events of one kind of entity, most recent first. */
const eventsOf = async (entity: AuditEntity): Promise<AuditEventResponse[]> =>
    auditListResponseSchema.parse(await admin('GET', `/audit-events?entity=${entity}`)).items;

describe('audit events', () => {
    it('say what changed with its current name and the item that shows it', async () => {
        const { id } = await admin<ProductAdminResponse>('POST', '/products', { name: 'Mesa' });
        await admin('POST', `/products/${id}/publications`, {
            site: 'design',
            slug: 'mesa',
            categoryIds: [categoryId]
        });
        await admin('PATCH', `/products/${id}`, { name: 'Mesa nueva' });
        await admin('PUT', '/sites/design/contents/home_seo', {
            data: { seoTitle: 'Inicio', seoDescription: null }
        });

        const [renamed] = await eventsOf('product');
        const [publication] = await eventsOf('product_publication');
        const [block] = await eventsOf('site_content');
        const [category] = await eventsOf('category');

        expect(renamed).toMatchObject({
            action: 'update',
            actor: { name: 'Prueba admin' },
            subject: { id, name: 'Mesa nueva', site: null },
            changes: { name: { from: 'Mesa', to: 'Mesa nueva' } }
        });
        expect(publication?.subject).toEqual({ id, name: 'Mesa nueva', site: 'design' });
        expect(publication?.entityId).not.toBe(id);
        expect(category?.subject).toMatchObject({ name: 'Muebles', site: 'design' });
        expect(block?.subject).toMatchObject({ name: 'home_seo', site: 'design' });
    });

    it('keep the name of what was deleted for good', async () => {
        const { id } = await admin<ProductAdminResponse>('POST', '/products', { name: 'Silla' });
        await admin('POST', `/products/${id}/publications`, {
            site: 'design',
            slug: 'silla',
            categoryIds: [categoryId]
        });
        await admin('DELETE', `/products/${id}/publications/design`);
        await admin('DELETE', `/products/${id}`);
        await admin('POST', `/products/${id}/purge`);
        const line = await admin<{ id: string }>('POST', '/lines', { name: 'Fina', slug: 'fina' });
        await admin('DELETE', `/lines/${line.id}`);
        await admin('POST', `/lines/${line.id}/purge`);

        const [product] = await eventsOf('product');
        const [publication] = await eventsOf('product_publication');
        const [purged, , created] = await eventsOf('line');

        expect(product).toMatchObject({ action: 'purge', subject: { id: null, name: 'Silla' } });
        expect(publication).toMatchObject({
            action: 'delete',
            subject: { id: null, name: 'Silla', site: 'design' },
            changes: { site: { from: 'design', to: null } }
        });
        expect(purged).toMatchObject({ action: 'purge', subject: { id: null, name: 'Fina' } });
        expect(created).toMatchObject({ action: 'create', subject: null });
    });

    it('never name the author of a review', async () => {
        const review = await admin<{ id: string }>('POST', '/reviews', {
            source: 'manual',
            authorName: 'Persona Ficticia',
            rating: 5
        });
        await admin('PATCH', `/reviews/${review.id}`, {
            sourceUrl: 'https://example.com/persona-ficticia'
        });
        const [live] = await eventsOf('review');
        await admin('DELETE', `/reviews/${review.id}`);
        await admin('POST', `/reviews/${review.id}/purge`);

        expect(live?.subject).toEqual({ id: review.id, name: null, site: null });
        const stored = JSON.stringify(await eventsOf('review'));
        expect(live?.changes).toEqual({ sourceUrl: { from: null, to: null } });
        expect(stored).not.toMatch(/persona.ficticia/i);
    });
});
