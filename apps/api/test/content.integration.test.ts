import { auditEvents, redirects, siteContentMedia } from '@repo/db';
import {
    branchPublicListResponseSchema,
    branchPublicResponseSchema,
    faqPublicListResponseSchema,
    type MediaUploadTicket,
    newsItemPublicListResponseSchema,
    newsItemPublicResponseSchema,
    partnerPublicListResponseSchema,
    projectAdminDetailSchema,
    projectPublicListResponseSchema,
    projectPublicResponseSchema,
    type RedirectAdminResponse,
    redirectAdminResponseSchema,
    redirectsPublicResponseSchema,
    reviewPublicListResponseSchema,
    servicePublicListResponseSchema,
    servicePublicResponseSchema,
    siteContentListResponseSchema,
    siteContentsPublicResponseSchema,
    sitemapResponseSchema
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

const site = 'institutional';
const unique = (name: string) => {
    count += 1;
    return `${name}-${count}`;
};
const open = async (path: string) => api.request(`/api/v1/sites/${site}${path}`);
const read = async (path: string) => (await (await open(path)).json()) as object;
const add = async (path: string, body: object, isPublished = true) => {
    const row = await editor<{ id: string }>('POST', path, body);
    if (isPublished) await editor('POST', `${path}/${row.id}/publish`);
    return row.id;
};
const addProject = async (isPublished = true) => {
    const slug = unique('obra');
    return { slug, id: await add('/projects', { site, title: slug, slug }, isPublished) };
};
const addBranch = async (isPublished = true) => {
    const slug = unique('sucursal');
    const body = { kind: 'showroom', name: slug, slug, locality: 'Local', province: 'Provincia' };
    return { slug, id: await add('/branches', body, isPublished) };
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

describe('projects', () => {
    it('show their gallery in the chosen order', async () => {
        const { id, slug } = await addProject();
        const [first, second] = [await addImage(), await addImage()];

        const dateOf = async () =>
            sitemapResponseSchema
                .parse(await read('/sitemap'))
                .items.find((item) => item.slug === slug)?.updatedAt ?? '';
        const before = await dateOf();
        const detail = await editor('PUT', `/projects/${id}/media`, { mediaIds: [second, first] });
        const page = projectPublicResponseSchema.parse(await read(`/projects/${slug}`));
        const list = projectPublicListResponseSchema.parse(await read('/projects?pageSize=100'));

        const ordered = [second, first];
        expect((await dateOf()) > before).toBe(true);
        expect(projectAdminDetailSchema.parse(detail).media.map(({ id }) => id)).toEqual(ordered);
        expect(page.media.map((media) => media.id)).toEqual(ordered);
        expect(list.items.find((item) => item.id === id)?.media[0]?.id).toBe(second);
        await editor('DELETE', `/media/${first}`, undefined, 409);
    });

    it('are not visible in the other site nor as drafts', async () => {
        const [visible, draft] = [await addProject(), await addProject(false)];

        const other = await api.request(`/api/v1/sites/design/projects/${visible.slug}`);

        expect(other.status).toBe(404);
        expect((await open(`/projects/${draft.slug}`)).status).toBe(404);
    });
});

describe('news', () => {
    const article = (slug: string) => ({
        kind: 'article',
        site,
        title: slug,
        slug,
        body: 'Texto'
    });
    const post = {
        kind: 'social_post',
        site,
        title: 'Publicación',
        slug: 'publicacion',
        socialNetwork: 'instagram',
        externalUrl: 'https://example.com/p/1'
    };

    it('mix own articles and social posts, most recent first', async () => {
        const slug = unique('nota');
        const older = await add('/news', {
            ...post,
            slug: unique('publicacion'),
            publishedAt: '2025-01-01T00:00:00.000Z'
        });
        const newer = await add('/news', article(slug));

        const { items } = newsItemPublicListResponseSchema.parse(await read('/news'));
        const page = newsItemPublicResponseSchema.parse(await read(`/news/${slug}`));

        expect(items.map((item) => item.id)).toEqual([newer, older]);
        expect(items[1]?.publishedAt).toBe('2025-01-01T00:00:00.000Z');
        expect(page.publishedAt).not.toBeNull();
    });

    it('reject a date that the database cannot store', async () => {
        await editor('POST', '/news', { ...post, publishedAt: '0000-01-01T00:00:00.000Z' }, 400);
    });

    it('do not change of kind', async () => {
        const id = await add('/news', article(unique('nota')));

        await editor('PATCH', `/news/${id}`, { kind: 'social_post', title: 'X' }, 400);
        await editor('PATCH', `/news/${id}`, { kind: 'article', title: 'X' });
    });

    it('keep the text of a social post as it was published, and let its photos change', async () => {
        const slug = unique('publicacion');
        const id = await add('/news', { ...post, slug });
        const mediaIds = [await addImage()];

        await editor('PATCH', `/news/${id}`, { kind: 'social_post', title: 'X' }, 400);
        await editor('PATCH', `/news/${id}`, { kind: 'article', title: 'X' }, 400);
        await editor('PUT', `/news/${id}/media`, { mediaIds });
        const page = newsItemPublicResponseSchema.parse(await read(`/news/${slug}`));
        await editor('POST', `/news/${id}/archive`);

        expect(page).toMatchObject({ kind: 'social_post', externalUrl: post.externalUrl });
        expect(page.media.map((media) => media.id)).toEqual(mediaIds);

        expect(await editor('GET', `/news/${id}`)).toMatchObject({
            title: post.title,
            status: 'archived',
            media: [{ id: mediaIds[0] }]
        });
    });
});

describe('lists of each site', () => {
    it('show services, partners, questions and reviews', async () => {
        const slug = unique('servicio');
        const cover = await addImage();
        const service = await add('/services', { site, name: slug, slug, coverMediaId: cover });
        const partner = await add('/partners', { logoMediaId: await addImage() });
        const faq = await add('/faqs', { site, question: '¿Prueba?', answer: 'Sí' });
        const page = servicePublicListResponseSchema.parse(await read('/services'));
        const partners = partnerPublicListResponseSchema.parse(await read('/partners'));
        const faqs = faqPublicListResponseSchema.parse(await read('/faqs'));

        expect(page.items).toMatchObject([{ id: service, cover: { id: cover } }]);
        expect(partners.items.map((item) => item.id)).toEqual([partner]);
        expect(faqs.items.map((item) => item.id)).toEqual([faq]);
    });

    it('do not mention a hidden branch in its reviews', async () => {
        const branch = await addBranch();
        const body = { source: 'google', authorName: 'Prueba', rating: 5, branchId: branch.id };
        const review = await add('/reviews', body);
        const branchOf = async () =>
            reviewPublicListResponseSchema
                .parse(await read('/reviews'))
                .items.find((item) => item.id === review)?.branchId;

        const before = await branchOf();
        await editor('DELETE', `/branches/${branch.id}`);
        const after = await branchOf();
        await editor('POST', '/reviews', body, 400);
        // Nobody edits what a customer wrote.
        await editor('PATCH', `/reviews/${review}`, { authorName: 'Otra Persona' }, 404);
        const events = await api.db
            .select()
            .from(auditEvents)
            .where(eq(auditEvents.entityId, review));
        expect(events.map(({ action }) => action)).toEqual(['create', 'publish']);
        expect(JSON.stringify(events)).not.toContain(body.authorName);

        expect([before, after]).toEqual([branch.id, null]);
    });

    it('share the branches between both sites', async () => {
        const { id, slug } = await addBranch();

        const other = await api.request('/api/v1/sites/design/branches');

        const { items } = branchPublicListResponseSchema.parse(await other.json());
        expect(items.some((item) => item.id === id)).toBe(true);
        expect(branchPublicResponseSchema.parse(await read(`/branches/${slug}`)).id).toBe(id);
    });

    it('are closed to sellers', async () => {
        const seller = createPanel({ api, cookie: (await api.createUser('comercial')).cookie });

        await seller('POST', '/faqs', { site, question: '¿?', answer: 'x' }, 403);
        await seller('PUT', `/sites/${site}/contents/hero`, { data: {} }, 403);
        await seller('GET', '/redirects', undefined, 403);
    });
});

describe('fixed blocks', () => {
    const hero = (imageMediaId: string | null) => ({
        title: 'Portada',
        subtitle: null,
        imageMediaId,
        videoMediaId: null,
        primaryLink: null,
        secondaryLink: null
    });
    const path = `/sites/${site}/contents/hero`;

    it('are replaced complete and protect the files that they use', async () => {
        const [first, second] = [await addImage(), await addImage()];

        await editor('PUT', path, { data: hero(first) });
        await editor('DELETE', `/media/${first}`, undefined, 409);
        await editor('PUT', path, { data: hero(second) });
        await editor('DELETE', `/media/${first}`);

        const page = siteContentsPublicResponseSchema.parse(await read('/contents'));
        const saved = await panel('GET', `/sites/${site}/contents`);
        expect(page.contents.hero?.imageMediaId).toBe(second);
        expect(page.media.map((media) => media.id)).toEqual([second]);
        expect(siteContentListResponseSchema.parse(saved).items).toHaveLength(1);
        expect(await api.db.select().from(siteContentMedia)).toHaveLength(1);
    });

    it('match their files and record only real changes', async () => {
        const id = await addImage();
        const contact = {
            phone: null,
            whatsapp: null,
            email: null,
            address: null,
            socialLinks: [{ network: 'instagram', url: 'https://example.com/' }]
        };
        const about = { title: 'Nosotros', body: 'Texto', imageMediaId: id.toUpperCase() };
        const put = (key: string, data: object) =>
            editor<{ id: string }>('PUT', `/sites/${site}/contents/${key}`, { data });

        await put('about', about);
        await put('contact', contact);
        const saved = await put('contact', contact);

        const page = siteContentsPublicResponseSchema.parse(await read('/contents'));
        expect(page.contents.about?.imageMediaId).toBe(id);
        const events = await api.db
            .select()
            .from(auditEvents)
            .where(eq(auditEvents.entityId, saved.id));
        expect(
            events.filter((event) => Object.keys(event.changes ?? {}).length === 0)
        ).toHaveLength(1);
    });

    it('reject a wrong shape, an unknown key and a file of another kind', async () => {
        await editor('PUT', path, { data: { ...hero(null), extra: 1 } }, 400);
        await editor('PUT', `/sites/${site}/contents/inventado`, { data: {} }, 400);
        const data = { ...hero(null), videoMediaId: await addImage() };
        await editor('PUT', path, { data }, 400);
    });
});

describe('redirects', () => {
    const create = (fromPath: string, toPath: string, status = 200) =>
        panel<RedirectAdminResponse>('POST', '/redirects', { site, fromPath, toPath }, status);
    const saved = async () => {
        const { items } = redirectsPublicResponseSchema.parse(await read('/redirects'));
        return new Map(items.map((item) => [item.fromPath, item.toPath]));
    };

    it('never form chains nor loops', async () => {
        const [a, b, c] = [`/${unique('a')}/`, `/${unique('b')}/`, `/${unique('c')}/`];

        await create(a, b);
        await create(b, a, 400);
        await create(`/${unique('x')}/`, a, 400);
        const second = redirectAdminResponseSchema.parse(await create(b, c));
        await create(a, c, 409);
        await panel('PATCH', `/redirects/${second.id}`, { toPath: b }, 400);
        await panel('PATCH', `/redirects/${second.id}`, { toPath: a }, 400);

        expect((await saved()).get(a)).toBe(c);
        expect((await saved()).get(b)).toBe(c);
    });

    it('do not form a loop with simultaneous changes', async () => {
        for (let round = 0; round < 5; round += 1) {
            const [a, b] = [`/${unique('m')}/`, `/${unique('n')}/`];
            const send = async (fromPath: string, toPath: string) => {
                const { cookie } = admin;
                const body = { site, fromPath, toPath };
                const path = '/api/v1/admin/redirects';
                return (await api.request(path, { method: 'POST', body, cookie })).status;
            };
            const admin = await api.createUser('admin');

            const statuses = await Promise.all([send(a, b), send(b, a)]);

            expect(statuses.sort()).toEqual([200, 400]);
        }
    });

    it('treat an address with and without its final slash as the same one', async () => {
        const [a, b, c] = [unique('p'), unique('q'), unique('r')];

        await create(`/${a}`, `/${a}/`, 400);
        await create(`/${a}`, `/${b}/`);
        await create(`/${b}`, `/${a}/`, 400);
        await create(`/${b}`, `/${c}/`);
        await create(`/${a}/`, `/${c}/`, 409);

        expect((await saved()).get(`/${a}/`)).toBe(`/${c}/`);
        await create('/viejo.html', `/${c}/`);
        expect((await saved()).has('/viejo.html')).toBe(true);
    });

    it('leave the address free when a page is published there', async () => {
        const { id, slug } = await addProject(false);
        await create(`/proyectos/${slug}`, '/otra/');

        await editor('POST', `/projects/${id}/publish`);

        expect([...(await saved()).keys()].some((path) => path.includes(slug))).toBe(false);
    });

    it('cannot start in a category that only its parent hides', async () => {
        const [parent, child] = [unique('madre'), unique('hija')];
        const parentId = await add('/categories', { site, name: parent, slug: parent }, false);
        await add('/categories', { site, name: child, slug: child, parentId });

        await create(`/catalogo/${child}/`, '/otra/', 400);
    });

    it('can be inverted', async () => {
        const [a, b] = [`/${unique('i')}/`, `/${unique('j')}/`];
        const { id } = await create(a, b);

        await panel('PATCH', `/redirects/${id}`, { fromPath: b, toPath: a });

        expect((await saved()).get(b)).toBe(a);
        expect((await saved()).has(a)).toBe(false);
    });

    it('cannot hide a published page', async () => {
        const { slug } = await addProject();

        await create(`/proyectos/${slug}/`, '/otra/', 400);
        await create(`/proyectos/${slug}`, '/otra/', 400);
        await create('/', '/otra/', 400);
    });

    it('are created by the pages that change their address and can be deleted', async () => {
        const { id, slug } = await addProject();
        const next = unique('obra');
        await editor('PATCH', `/projects/${id}`, { slug: next });
        const fromPath = `/proyectos/${slug}/`;
        const [created] = await api.db
            .select()
            .from(redirects)
            .where(eq(redirects.fromPath, fromPath));

        const before = (await saved()).get(fromPath);
        await editor('DELETE', `/redirects/${created?.id}`, undefined, 403);
        await panel('DELETE', `/redirects/${created?.id}`);
        await panel('DELETE', `/redirects/${created?.id}`, undefined, 404);

        expect([before, created?.origin]).toEqual([`/proyectos/${next}/`, 'automatic']);
        expect((await saved()).has(fromPath)).toBe(false);
        const events = await api.db
            .select()
            .from(auditEvents)
            .where(eq(auditEvents.entityId, created?.id ?? ''));
        expect(events.map((event) => event.action).sort()).toEqual(['create', 'purge']);
    });

    it('of a shared page exist in both sites', async () => {
        const { id, slug } = await addBranch();

        await editor('PATCH', `/branches/${id}`, { slug: unique('sucursal') });

        const rows = await api.db
            .select()
            .from(redirects)
            .where(eq(redirects.fromPath, `/sucursales/${slug}/`));
        expect(rows.map((row) => row.site).sort()).toEqual(['design', 'institutional']);
    });
});

describe('sitemap', () => {
    it('lists the published pages only', async () => {
        const [visible, draft, branch] = [
            await addProject(),
            await addProject(false),
            await addBranch()
        ];

        const { items } = sitemapResponseSchema.parse(await read('/sitemap'));

        const has = (kind: string, slug: string) =>
            items.some((item) => item.kind === kind && item.slug === slug);
        expect(has('project', visible.slug)).toBe(true);
        expect(has('branch', branch.slug)).toBe(true);
        expect(has('project', draft.slug)).toBe(false);
    });
});

describe('previews of content', () => {
    it('show each kind of draft with the shape of its page', async () => {
        const [project, branch] = [await addProject(false), await addBranch(false)];
        const [slug, note] = [unique('servicio'), unique('nota')];
        const service = await add('/services', { site, name: slug, slug }, false);
        const news = await add(
            '/news',
            { kind: 'article', site, title: note, slug: note, body: 'x' },
            false
        );
        const cases = [
            { entity: 'project', id: project.id, schema: projectPublicResponseSchema },
            { entity: 'branch', id: branch.id, schema: branchPublicResponseSchema },
            { entity: 'service', id: service, schema: servicePublicResponseSchema },
            { entity: 'news', id: news, schema: newsItemPublicResponseSchema }
        ];

        for (const { entity, id, schema } of cases) {
            const body = { site, entity, id };
            const { token } = await editor<{ token: string }>('POST', '/previews', body);
            const page = await api.request(`/api/v1/previews/${entity}/${token}`);
            expect(schema.parse(await page.json()).id).toBe(id);
        }
    });
});
