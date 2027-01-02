import { expect } from '@playwright/test';
import { ADMIN_SESSION, API_URL, PANEL_URL, send, test, upload } from './support.ts';

const WEB_URL = 'http://127.0.0.1:4321';

test.use({ storageState: ADMIN_SESSION });

test('each section leads to its pages, with only what is loaded', async ({ page, request }) => {
    const publish = async (section: string, data: object) => {
        const item = await send({ request, path: section, data });
        await send({ request, path: `${section}/${item.id}/publish` });
        return item.id as string;
    };
    const cover = await upload({ request, altText: 'Foto de las páginas' });
    await publish('services', {
        site: 'institutional',
        name: 'Servicio de las páginas',
        slug: 'servicio-paginas',
        description: 'Texto **fuerte** del servicio.',
        coverMediaId: cover
    });
    await publish('services', {
        site: 'institutional',
        name: 'Segundo servicio de las páginas',
        slug: 'segundo-servicio-paginas'
    });
    await publish('branches', {
        kind: 'showroom',
        name: 'Sucursal de las páginas',
        slug: 'sucursal-paginas',
        locality: 'Colón',
        province: 'Entre Ríos',
        address: 'Calle Falsa 1',
        phone: '03447 555010',
        openingHours: 'Lunes a viernes\nde 8 a 12'
    });
    await publish('news', {
        site: 'institutional',
        kind: 'article',
        title: 'Novedad de las páginas',
        slug: 'novedad-paginas',
        body: '## Una parte\n\nCuerpo de la novedad.'
    });
    await publish('news', {
        site: 'institutional',
        kind: 'social_post',
        title: 'Publicación de las páginas',
        slug: 'publicacion-de-las-paginas',
        summary: 'Publicación de las páginas\nResto del texto.',
        socialNetwork: 'instagram',
        externalUrl: 'https://www.instagram.com/p/ejemplo/'
    });
    const main = page.getByRole('main');
    const heading = (name: string) => page.getByRole('heading', { level: 1, name, exact: true });

    await page.goto(`${WEB_URL}/servicios/`);
    await main.getByRole('link', { name: 'Servicio de las páginas', exact: true }).click();
    await expect(heading('Servicio de las páginas')).toBeVisible();
    await expect(page.locator('strong', { hasText: 'fuerte' })).toBeVisible();
    await main.getByRole('link', { name: 'Segundo servicio de las páginas' }).click();
    await expect(heading('Segundo servicio de las páginas')).toBeVisible();

    await page.goto(`${WEB_URL}/sucursales/`);
    await main.getByRole('link', { name: 'Sucursal de las páginas' }).click();
    await expect(heading('Sucursal de las páginas')).toBeVisible();
    await expect(main.getByText('de 8 a 12')).toBeVisible();
    await expect(main.getByRole('link', { name: '03447 555010' })).toHaveAttribute(
        'href',
        'tel:03447555010'
    );
    await expect(main.getByRole('link', { name: 'Cómo llegar' })).toHaveAttribute(
        'href',
        /query=Calle%20Falsa%201%2C%20Col%C3%B3n%2C%20Entre%20R%C3%ADos$/
    );
    await expect(main.getByText('WhatsApp')).toHaveCount(0);

    await page.goto(`${WEB_URL}/novedades/`);
    const post = main.getByRole('article').filter({ hasText: 'Publicación de las páginas' });
    await expect(post.getByText('Resto del texto.', { exact: true })).toBeVisible();
    // A post has its page here, which links to the original.
    await post.getByRole('link').click();
    await expect(heading('Publicación de las páginas')).toBeVisible();
    await expect(main.getByText('Resto del texto.', { exact: true })).toBeVisible();
    await expect(
        main.getByRole('link', { name: 'Ver la publicación en Instagram' })
    ).toHaveAttribute('href', 'https://www.instagram.com/p/ejemplo/');
    await page.goto(`${WEB_URL}/novedades/`);
    await main.getByRole('link', { name: 'Novedad de las páginas' }).click();
    await expect(heading('Novedad de las páginas')).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Una parte' })).toBeVisible();
});

test('a project shows its gallery and the fixed pages their blocks', async ({ page, request }) => {
    const project = await send({
        request,
        path: 'projects',
        data: {
            site: 'institutional',
            title: 'Obra de las páginas',
            slug: 'obra-paginas',
            location: 'Colón',
            year: 2025
        }
    });
    const mediaIds = [
        await upload({ request, altText: 'Frente de la obra' }),
        await upload({ request, altText: 'Interior de la obra' })
    ];
    const gallery = { mediaIds };
    const path = `projects/${project.id}/media`;
    await send({ request, method: 'put', path, data: gallery });
    await send({ request, path: `projects/${project.id}/publish` });
    const about = { title: 'Nosotros en las páginas', body: 'Texto propio.', imageMediaId: null };
    const saved = await request.put(`${API_URL}/admin/sites/institutional/contents/about`, {
        data: { data: about },
        headers: { origin: PANEL_URL }
    });
    expect(saved.ok()).toBe(true);

    await page.goto(`${WEB_URL}/proyectos/`);
    await page.getByRole('main').getByRole('link', { name: 'Obra de las páginas' }).click();
    await expect(page.getByText('Colón, 2025')).toBeVisible();
    await expect(page.getByRole('img', { name: 'Interior de la obra' })).toBeVisible();

    await page.goto(`${WEB_URL}/nosotros/`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nosotros en las páginas');
    await expect(page.getByText('Texto propio.')).toBeVisible();
    await page.goto(`${WEB_URL}/colores/`);
    await expect(page.getByRole('heading', { name: 'Negro de ejemplo' })).toBeVisible();
    await page.goto(`${WEB_URL}/contacto/`);
    await expect(page.getByRole('link', { name: 'Pedir un presupuesto' })).toBeVisible();
});

test('every link of the menu and the footer leads to a page', async ({ page, request }) => {
    test.setTimeout(60_000);
    const own = {
        site: 'institutional',
        title: 'Otra obra de las páginas',
        slug: 'otra-obra-paginas'
    };
    const { id } = await send({ request, path: 'projects', data: own });
    await send({ request, path: `projects/${id}/publish` });
    await page.goto(WEB_URL);
    const links = page.locator('header a[href^="/"], footer a[href^="/"]');
    const addresses = await links.evaluateAll((all) =>
        all.map((link) => link.getAttribute('href'))
    );

    for (const address of new Set(addresses)) {
        expect((await request.get(`${WEB_URL}${address}`)).status(), `${address}`).toBe(200);
    }
    for (const section of ['proyectos', 'novedades', 'servicios', 'sucursales']) {
        const missing = await request.get(`${WEB_URL}/${section}/no-existe/`);
        expect(missing.status(), section).toBe(404);
    }
    const pastTheEnd = await request.get(`${WEB_URL}/proyectos/?page=900`, { maxRedirects: 0 });
    expect(pastTheEnd.headers().location).toBe('/proyectos/');

    // On a phone nothing goes out of the screen.
    await page.setViewportSize({ width: 320, height: 700 });
    for (const address of new Set(addresses)) {
        await page.goto(`${WEB_URL}${address}`);
        const extra = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth
        );
        expect(extra, `${address}`).toBe(0);
    }
});

test('search engines find each page once, and old addresses lead to the new ones', async ({
    page,
    request
}) => {
    const project = { site: 'institutional', title: 'Obra buscada', slug: 'obra-buscada' };
    const { id } = await send({ request, path: 'projects', data: project });
    await send({ request, path: `projects/${id}/publish` });
    await send({
        request,
        path: 'redirects',
        data: {
            site: 'institutional',
            fromPath: '/obra-vieja.html',
            toPath: '/proyectos/obra-buscada/'
        }
    });

    const moved = await request.get(`${WEB_URL}/obra-vieja.html?utm_source=x`, { maxRedirects: 0 });
    expect(moved.status()).toBe(301);
    expect(moved.headers().location).toBe('/proyectos/obra-buscada/?utm_source=x');

    const sitemap = await request.get(`${WEB_URL}/sitemap.xml`);
    expect(sitemap.headers()['content-type']).toContain('application/xml');
    expect(await sitemap.text()).toContain('/proyectos/obra-buscada/</loc>');
    expect((await request.get(`${WEB_URL}/robots.txt`)).status()).toBe(200);

    const answer = await page.goto(`${WEB_URL}/proyectos/obra-buscada/?utm_source=x`);
    // Only the published site can appear in a search engine, and this one is a copy.
    expect(answer?.headers()['x-robots-tag']).toContain('noindex');
    expect(answer?.headers()['content-encoding']).toBe('gzip');
    const canonical = page.locator('link[rel="canonical"]');
    await expect(canonical).toHaveAttribute('href', /\/proyectos\/obra-buscada\/$/);
    await expect(page).toHaveTitle('Obra buscada | Proyectos | Aluplast');
    const data = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(data.map((text) => JSON.parse(text)['@type'])).toContain('BreadcrumbList');

    // Only a list has pages.
    await page.goto(`${WEB_URL}/contacto/?page=2`);
    await expect(canonical).toHaveAttribute('href', /\/contacto\/$/);
    await page.goto(`${WEB_URL}/catalogo/?q=puerta`);
    await expect(canonical).toHaveCount(0);
});
