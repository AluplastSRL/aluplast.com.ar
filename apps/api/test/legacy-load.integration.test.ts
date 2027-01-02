import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    createJournal,
    createLoadApi,
    createLoadPlan,
    type FetchFn,
    type FileSource,
    readManifests,
    runLoad,
    testEmail
} from '@repo/legacy-catalog/load';
import {
    type ProductAdminListResponse,
    type ProductAdminResponse,
    type ProjectListResponse,
    productPublicListResponseSchema,
    USER_ROLES
} from '@repo/schemas';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPanel, createTestApi, PASSWORD, type Panel, PNG, type TestApi } from './support.ts';

const DATA = path.join(fileURLToPath(new URL('../../..', import.meta.url)), 'data/legacy');
const PDF = Buffer.from('%PDF-1.7\n%%EOF');
const LOST = 'linea-5000';
const EDITED = 'baranda-fintegral';
const WINDOW = 'ventana-corrediza';
const USERS_PASSWORD = 'A passw0rd for the tests!';

const source: FileSource = async ({ url }) => new Uint8Array(url.endsWith('.pdf') ? PDF : PNG);

describe('load of the old site', () => {
    let api: TestApi;
    let email: string;
    let panel: Panel;
    // Shared by every run: the API limits the sign-ins of each address.
    let addresses = 0;

    beforeAll(async () => {
        api = await createTestApi();
        const admin = await api.createUser('admin');
        ({ email } = admin);
        panel = createPanel({ api, cookie: admin.cookie });
    });
    afterAll(async () => api.drop());

    /** Runs the whole load inside this process. The old site is never contacted. */
    const load = async ({
        source,
        failAt
    }: {
        readonly source: FileSource | null;
        /** Route that fails, as if the connection were lost. */
        readonly failAt?: RegExp;
    }) => {
        let hasFailed = false;
        const fetchFn: FetchFn = async (url, options) => {
            if (!hasFailed && failAt?.test(url)) {
                hasFailed = true;
                throw new Error('connection lost');
            }
            const headers = new Headers(options.headers);
            addresses += 1;
            // Node adds it to every request, and the sign-in then asks for an origin.
            headers.set('sec-fetch-mode', 'cors');
            headers.set('x-test-ip', `10.9.${addresses >> 8}.${addresses & 255}`);
            return api.app.request(url, { ...options, headers });
        };
        const { catalog, content } = createLoadPlan({
            manifests: await readManifests({ dir: DATA })
        });
        // Every element is loaded, but two images of each are enough and take half the time.
        const plan = {
            catalog: {
                ...catalog,
                products: catalog.products.map((product) => ({
                    ...product,
                    imageUrls: product.imageUrls.slice(0, 2)
                }))
            },
            content: {
                ...content,
                projects: content.projects.map((project) => ({
                    ...project,
                    mediaUrls: project.mediaUrls.slice(0, 2)
                }))
            }
        };
        const client = await createLoadApi({
            origin: api.config.apiUrl,
            email,
            password: PASSWORD,
            fetchFn
        });
        const journal = createJournal();
        await runLoad({ api: client, plan, source, usersPassword: USERS_PASSWORD, journal });
        return journal;
    };

    it('loads everything once and lets each test user in', async () => {
        const texts = await load({ source: null });
        const files = await load({ source });
        const repeated = await load({ source });

        expect([texts, files, repeated].flatMap(({ problems }) => problems)).toEqual([]);
        expect(Object.fromEntries(texts.counts)).toMatchObject({
            'Usuarios de prueba': 3,
            Productos: 114,
            'Productos en borrador': 2,
            Obras: 62
        });
        // The files reach what an earlier run left without them.
        expect(files.counts.get('Empresas')).toBe(36);
        expect(files.counts.get('Productos')).toBeUndefined();
        const visible = await api.request('/api/v1/sites/institutional/products?pageSize=100');
        const { items } = productPublicListResponseSchema.parse(await visible.json());
        expect(items.filter(({ cover }) => cover === null).length).toBeLessThan(5);
        expect([...repeated.counts]).toEqual([]);
        expect(repeated.notes.filter((note) => note.startsWith('No está publicado'))).toEqual([]);
        for (const role of USER_ROLES) {
            expect((await api.signIn(testEmail({ role }), USERS_PASSWORD)).status).toBe(200);
        }
    }, 120_000);

    it('finishes an interrupted run and respects what was edited', async () => {
        const find = async (slug: string) => {
            const path = '/products?pageSize=100&q=';
            const { items } = await panel<ProductAdminListResponse>(
                'GET',
                `${path}${slug === LOST ? 'Línea 5000' : 'Frente Integral'}`
            );
            return items.filter(({ publications }) => publications.some((p) => p.slug === slug));
        };
        const [lost] = await find(LOST);
        const [edited] = await find(EDITED);
        const projects = await panel<ProjectListResponse>('GET', '/projects');
        const project = projects.items[0];
        if (!lost || !edited || !project) throw new Error('Not loaded');
        // Somebody hides a project and takes a photo out of a product.
        await panel('DELETE', `/projects/${project.id}`);
        const { media } = await panel<ProductAdminResponse>('GET', `/products/${edited.id}`);
        const kept = media.slice(1).map(({ mediaId, role }) => ({ mediaId, role }));
        expect(kept.length).toBeGreaterThan(0);
        await panel('PUT', `/products/${edited.id}/media`, { media: kept });
        // Out of the trash, it stays hidden until somebody publishes it.
        await panel('DELETE', `/products/${edited.id}`);
        await panel('POST', `/products/${edited.id}/restore`);
        // A run was cut before one product reached its site.
        await panel('DELETE', `/products/${lost.id}`);
        await panel('POST', `/products/${lost.id}/purge`);
        await panel('POST', '/products', { name: lost.name });

        const failed = await load({ source, failAt: /publications$/ });
        const finished = await load({ source });

        // What fails leaves nothing behind, so the next run can create it.
        expect(failed.problems).toHaveLength(1);
        expect(failed.notes.filter((note) => note.startsWith('A la papelera'))).toHaveLength(1);
        expect(finished.problems).toEqual([]);
        expect(await find(LOST)).toMatchObject([{ publications: [{ status: 'published' }] }]);
        expect(await find(EDITED)).toMatchObject([{ publications: [{ status: 'archived' }] }]);
        const after = await panel<ProductAdminResponse>('GET', `/products/${edited.id}`);
        expect(after.media).toHaveLength(kept.length);
        const trash = await panel<ProjectListResponse>('GET', '/projects?deleted=true');
        expect(trash.items.map(({ id }) => id)).toEqual([project.id]);

        // Cut one step later, the product is complete and only has to be published.
        const [again] = await find(LOST);
        if (!again) throw new Error('Not loaded');
        await panel('DELETE', `/products/${again.id}`);
        await panel('POST', `/products/${again.id}/purge`);
        const draft = await panel<ProductAdminResponse>('POST', '/products', { name: lost.name });
        await panel('POST', `/products/${draft.id}/publications`, {
            site: 'institutional',
            slug: LOST,
            categoryIds: []
        });
        expect((await load({ source })).problems).toEqual([]);
        expect(await find(LOST)).toMatchObject([
            { id: draft.id, publications: [{ status: 'published' }] }
        ]);
    }, 120_000);

    it('gives its lines and colors to a window that was left without them', async () => {
        const { items } = await panel<ProductAdminListResponse>(
            'GET',
            `/products?pageSize=100&q=${encodeURIComponent('Ventana Corrediza')}`
        );
        const found = items.find(({ publications }) =>
            publications.some(({ slug }) => slug === WINDOW)
        );
        if (!found) throw new Error('Not loaded');
        const read = () => panel<ProductAdminResponse>('GET', `/products/${found.id}`);
        const before = await read();
        await panel('PUT', `/products/${found.id}/finishes`, { finishes: [] });
        for (const { id } of before.lines.slice(1)) {
            await panel('DELETE', `/products/${found.id}/lines/${id}`);
        }

        // The first run is cut after saving a line, and the next one finishes.
        const failed = await load({ source: null, failAt: /finishes$/ });
        const halfway = await read();
        const finished = await load({ source: null });
        const after = await read();

        expect(failed.problems).toHaveLength(1);
        expect(halfway.lines).toHaveLength(3);
        expect(halfway.finishes).toEqual([]);
        expect(finished.problems).toEqual([]);
        expect(after.lines.map(({ lineId }) => lineId).sort()).toEqual(
            before.lines.map(({ lineId }) => lineId).sort()
        );
        expect(after.finishes).toHaveLength(16);

        // With some color, somebody chose them.
        const [kept] = after.finishes;
        await panel('PUT', `/products/${found.id}/finishes`, {
            finishes: [{ finishId: kept?.finishId, productLineId: null }]
        });
        await load({ source: null });
        expect((await read()).finishes).toHaveLength(1);
    }, 120_000);
});
