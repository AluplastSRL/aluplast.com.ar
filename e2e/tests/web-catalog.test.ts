import { type APIRequestContext, expect } from '@playwright/test';
import { ADMIN_SESSION, API_URL, PANEL_URL, PICTURE, test } from './support.ts';

const WEB_URL = 'http://127.0.0.1:4321';

test.use({ storageState: ADMIN_SESSION });

/** Loads content as the panel does and returns the answer. */
async function send({
    request,
    method = 'post',
    path,
    data
}: {
    readonly request: APIRequestContext;
    readonly method?: 'post' | 'put';
    readonly path: string;
    readonly data?: object;
}) {
    const answer = await request[method](`${API_URL}/admin/${path}`, {
        ...(data && { data }),
        headers: { origin: PANEL_URL }
    });
    expect(answer.ok(), `${path}: ${answer.status()}`).toBe(true);
    return answer.json();
}

/** Uploads a picture and returns its id. */
async function upload({
    request,
    altText
}: {
    readonly request: APIRequestContext;
    readonly altText: string;
}): Promise<string> {
    const ticket = await send({
        request,
        path: 'media/uploads',
        data: {
            kind: 'image',
            originalName: PICTURE.name,
            mimeType: PICTURE.mimeType,
            byteSize: PICTURE.buffer.length,
            altText
        }
    });
    const sent = await request.fetch(ticket.upload.url, {
        method: ticket.upload.method,
        data: PICTURE.buffer,
        headers: { origin: PANEL_URL, 'content-type': PICTURE.mimeType }
    });
    expect(sent.ok()).toBe(true);
    await send({ request, path: `media/${ticket.media.id}/confirm` });
    return ticket.media.id;
}

test('a product is found with the filters and asked for with what was chosen', async ({ page }) => {
    const { request } = page;
    const publishNew = async (path: string, data: object) => {
        const item = await send({ request, path, data });
        await send({ request, path: `${path}/${item.id}/publish` });
        return item;
    };
    const category = await publishNew('categories', {
        site: 'institutional',
        name: 'Recorrido',
        slug: 'recorrido'
    });
    const [low, high] = [
        await publishNew('lines', { name: 'Línea Uno', slug: 'linea-uno', tier: 'low' }),
        await publishNew('lines', { name: 'Línea Dos', slug: 'linea-dos', tier: 'high' })
    ];
    const finish = (name: string, slug: string) =>
        publishNew('finishes', { kind: 'structure', name, slug, colorHex: '#123456' });
    const [blue, red] = [
        await finish('Azul uno', 'azul-uno'),
        await finish('Rojo dos', 'rojo-dos')
    ];

    const publishProduct = async (name: string, slug: string, data: object) => {
        const product = await send({ request, path: 'products', data: { name, ...data } });
        await send({
            request,
            path: `products/${product.id}/publications`,
            data: { site: 'institutional', slug, categoryIds: [category.id] }
        });
        return product.id as string;
    };
    const id = await publishProduct('Puerta del recorrido', 'puerta-del-recorrido', {
        description:
            '### Puerta del recorrido\n\n**Fuerte** y [trampa](javascript:alert(1))\n\n<b>etiqueta</b>'
    });
    const path = `products/${id}`;
    await send({ request, path: `${path}/lines`, data: { lineId: low.id } });
    const withLines = await send({ request, path: `${path}/lines`, data: { lineId: high.id } });
    const lineOf = (lineId: string) =>
        withLines.lines.find((line: { lineId: string }) => line.lineId === lineId).id;
    await send({
        request,
        method: 'put',
        path: `${path}/finishes`,
        data: {
            finishes: [
                { finishId: blue.id, productLineId: null },
                { finishId: red.id, productLineId: lineOf(high.id) }
            ]
        }
    });
    const [general, own] = [
        await upload({ request, altText: 'Foto general' }),
        await upload({ request, altText: 'Foto de la línea dos' })
    ];
    await send({
        request,
        method: 'put',
        path: `${path}/media`,
        data: {
            media: [
                { mediaId: general, role: 'gallery' },
                { mediaId: own, role: 'gallery', productLineId: lineOf(high.id) }
            ]
        }
    });
    await send({ request, path: `${path}/publications/institutional/publish` });
    const other = await publishProduct('Ventana del recorrido', 'ventana-del-recorrido', {});
    await send({ request, path: `products/${other}/publications/institutional/publish` });

    // Filtering does not load the page again and can be undone with the browser.
    await page.goto(`${WEB_URL}/catalogo/recorrido/`);
    const count = page.locator('[data-count]');
    await expect(count).toHaveText('2 productos');
    await page.evaluate(() => document.body.setAttribute('data-same-page', ''));
    await page.getByRole('radio', { name: /Línea Dos/ }).check();
    await expect(count).toHaveText('1 producto');
    await expect(page.getByRole('status')).toHaveText('1 producto');
    await expect(page).toHaveURL(/\?line=linea-dos$/);
    await expect(page.getByRole('radio', { name: /Línea Dos/ })).toBeFocused();
    await expect(page.locator('body')).toHaveAttribute('data-same-page');
    await page.evaluate(() => {
        location.hash = 'contenido';
    });
    await expect(page.locator('body')).toHaveAttribute('data-same-page');
    await page.getByRole('searchbox').fill('no existe');
    await page.getByRole('searchbox').press('Enter');
    await expect(page).toHaveURL(/\?line=linea-dos&q=no\+existe$/);
    await page.getByRole('link', { name: 'Quitar el filtro «no existe»' }).click();
    await expect(count).toHaveText('1 producto');
    await expect(page.getByRole('searchbox')).toHaveValue('');
    await page.getByRole('link', { name: 'Quitar el filtro Línea Dos' }).click();
    await expect(count).toHaveText('2 productos');
    await page.goBack();
    await expect(count).toHaveText('1 producto');
    await expect(page.getByRole('radio', { name: /Línea Dos/ })).toBeChecked();
    await page.getByRole('searchbox').fill('no existe');
    await page.getByRole('searchbox').press('Enter');
    await expect(page.getByText('No hay productos con esos filtros')).toBeVisible();
    await page.getByRole('link', { name: 'Quitar los filtros' }).click();
    await page.getByRole('link', { name: 'Puerta del recorrido' }).click();

    // The text has its format, and nothing in it can run.
    await expect(page.getByRole('heading', { name: 'Puerta del recorrido' })).toHaveCount(1);
    await expect(page.locator('strong', { hasText: 'Fuerte' })).toBeVisible();
    await expect(page.getByText('trampa')).toBeVisible();
    await expect(page.getByRole('link', { name: 'trampa' })).toHaveCount(0);
    await expect(page.locator('a[href^="javascript"]')).toHaveCount(0);

    // Each line has its own colors and photos.
    await page.getByRole('radio', { name: /Línea Dos/ }).check();
    await expect(page.getByRole('img', { name: 'Foto de la línea dos' })).toBeVisible();
    await page.getByRole('radio', { name: 'Rojo dos' }).check();
    await expect(page.getByRole('group', { name: 'Color: Rojo dos' })).toBeVisible();
    await page.getByRole('radio', { name: /Línea Uno/ }).check();
    await expect(page.getByRole('img', { name: 'Foto general' })).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Rojo dos' })).toBeHidden();
    await expect(page.getByRole('group', { name: 'Color: elija uno' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ventana del recorrido' })).toBeVisible();

    // A color of a single line asks for that line before going to the order.
    await send({
        request,
        path: `${path}/variants`,
        data: {
            name: 'Combinación de la dos',
            productLineId: lineOf(high.id),
            availability: 'available',
            finishIds: []
        }
    });
    await page.reload();
    const add = page.getByRole('button', { name: 'Agregar al pedido' });
    await page.getByRole('radio', { name: 'Rojo dos' }).check();
    await add.click();
    await expect(page.getByText('Elija también la línea')).toBeVisible();

    // A combination brings its line, and what it does not define is still chosen.
    await page.getByRole('radio', { name: /Combinación de la dos/ }).check();
    await expect(page.getByRole('radio', { name: /Línea Dos/ })).toBeDisabled();
    await expect(page.getByRole('radio', { name: 'Rojo dos' })).toBeChecked();
    await add.click();
    await expect(page.getByText('Agregado a su pedido.')).toBeVisible();
    await page.getByRole('link', { name: 'Ver mi pedido y enviarlo' }).click();
    await expect(page.getByText('Combinación de la dos, Rojo dos')).toBeVisible();
    await page.getByRole('button', { name: 'Continuar con sus datos' }).click();
    await page.getByLabel('Nombre y apellido').fill('Visita del recorrido');
    await page.getByLabel('Correo electrónico').fill('recorrido@example.com');
    await page.getByLabel('Teléfono').fill('3455550100');
    await page.getByLabel('Localidad').fill('Concordia');
    await page.getByRole('button', { name: 'Enviar el pedido' }).click();
    await expect(page.getByRole('heading', { name: 'Pedido enviado' })).toBeVisible();
});

test('the catalog answers well to addresses that make no sense', async ({ page, request }) => {
    for (const path of ['/catalogo/no-existe/', '/productos/no-existe/']) {
        const response = await page.goto(`${WEB_URL}${path}`);
        expect(response?.status()).toBe(404);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(
            'No encontramos esta página'
        );
    }
    for (const search of ['?page=9999', '?attr.no-existe=a']) {
        const answer = await request.get(`${WEB_URL}/catalogo/${search}`, { maxRedirects: 0 });
        expect(answer.status()).toBe(302);
        expect(answer.headers().location).toBe('/catalogo/');
    }
});
