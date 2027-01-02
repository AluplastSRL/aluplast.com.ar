import { expect } from '@playwright/test';
import { ADMIN_SESSION, send, test, upload } from './support.ts';

const WEB_URL = 'http://127.0.0.1:4321';

test.use({ storageState: ADMIN_SESSION });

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
            '### Puerta del recorrido\n\nAbre fácil.\n\n- **Fuerte** y [trampa](javascript:alert(1))\n\n<b>etiqueta</b>'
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
    // The filters appear only when they divide the list: two products of a line, and one without.
    const third = await publishProduct('Portón del recorrido', 'porton-del-recorrido', {});
    await send({ request, path: `products/${third}/lines`, data: { lineId: high.id } });
    await send({ request, path: `products/${third}/publications/institutional/publish` });

    // Filtering does not load the page again and can be undone with the browser.
    await page.goto(`${WEB_URL}/catalogo/recorrido/`);
    const count = page.locator('[data-count]').first();
    const openLines = page.getByRole('button', { name: /^Línea/ });
    const lineTwo = page.getByRole('checkbox', { name: /Línea Dos/ });
    await expect(count).toHaveText('3 productos');
    await expect(lineTwo).toBeHidden();
    await openLines.click();
    await page.getByRole('heading', { level: 1 }).click();
    await expect(lineTwo).toBeHidden();
    await openLines.click();
    await page.evaluate(() => document.body.setAttribute('data-same-page', ''));
    await page.getByText('Línea Dos', { exact: true }).first().click();
    await expect(lineTwo).toBeVisible();
    await expect(count).toHaveText('2 productos');
    await expect(page.getByRole('status')).toHaveText('2 productos');
    await expect(page).toHaveURL(/\?line=linea-dos$/);
    // The menu stays open to choose more, and Escape closes it.
    await expect(lineTwo).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(openLines).toBeFocused();
    await expect(openLines).toHaveText('Línea (1)');
    await expect(lineTwo).toBeHidden();
    await expect(page.locator('body')).toHaveAttribute('data-same-page');
    await page.evaluate(() => {
        location.hash = 'contenido';
    });
    await expect(page.locator('body')).toHaveAttribute('data-same-page');
    // The search does not wait for a button, and the whole word is one step back.
    await page.getByRole('searchbox').pressSequentially('no existe', { delay: 60 });
    await expect(page).toHaveURL(/\?line=linea-dos&q=no\+existe$/);
    await expect(page.getByRole('searchbox')).toBeFocused();
    await expect(page.getByRole('searchbox')).toHaveValue('no existe');
    await page.getByRole('link', { name: 'Quitar el filtro «no existe»' }).click();
    await expect(count).toHaveText('2 productos');
    await expect(page.getByRole('searchbox')).toHaveValue('');
    await page.getByRole('link', { name: 'Quitar el filtro Línea Dos' }).click();
    await expect(count).toHaveText('3 productos');
    await page.goBack();
    await expect(count).toHaveText('2 productos');
    await page.waitForLoadState();
    await openLines.click();
    await expect(lineTwo).toBeChecked();
    await page.getByRole('button', { name: /^Ordenar por/ }).click();
    await page.getByRole('radio', { name: 'Nombre, Z a A' }).check();
    await expect(page).toHaveURL(/\?line=linea-dos&sort=-name$/);
    await expect(page.locator('[data-opens-photo] a')).toHaveText([
        'Puerta del recorrido',
        'Portón del recorrido'
    ]);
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

test('on a phone the filters are in a sheet', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${WEB_URL}/catalogo/recorrido/`);
    const sheet = page.getByRole('group', { name: 'Filtros' });
    const open = page.getByRole('button', { name: 'Filtros', exact: true });
    await expect(sheet).toBeHidden();

    // The focus goes into the sheet, and it closes when the focus leaves it.
    await open.click();
    await expect(page.getByRole('button', { name: 'Cerrar los filtros' })).toBeFocused();
    await sheet.getByRole('button', { name: 'Ver 3 productos' }).focus();
    await page.keyboard.press('Tab');
    await expect(sheet).toBeHidden();

    await open.click();
    await sheet.getByText('Línea Dos', { exact: true }).click();
    await sheet.getByRole('button', { name: 'Ver 2 productos' }).click();

    await expect(sheet).toBeHidden();
    await expect(page.getByRole('button', { name: 'Filtros (1)' })).toBeFocused();
    await expect(page.locator('[data-opens-photo]')).toHaveCount(2);
});

test('the list answers to the last thing that was written', async ({ page }) => {
    // The server takes long with the first letters, and they are deleted meanwhile.
    await page.route(/[?&]q=porton/, async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        await route.continue().catch(() => undefined);
    });
    await page.goto(`${WEB_URL}/catalogo/recorrido/`);
    const search = page.getByRole('searchbox');
    const asked = page.waitForRequest(/[?&]q=porton/);
    await search.fill('porton');
    await asked;
    await search.fill('');
    await page.waitForTimeout(2200);
    await expect(page).toHaveURL(/\/catalogo\/recorrido\/$/);
    await expect(page.locator('[data-opens-photo]')).toHaveCount(3);

    // What is written while a filter answers is not lost.
    await page.route(/\?line=linea-dos$/, async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 600));
        await route.continue().catch(() => undefined);
    });
    await page.getByRole('button', { name: /^Línea/ }).click();
    await page.getByRole('checkbox', { name: /Línea Dos/ }).check();
    await search.pressSequentially('puerta', { delay: 150 });
    await expect(page).toHaveURL(/\?line=linea-dos&q=puerta$/);
    await expect(search).toHaveValue('puerta');
    await expect(page.locator('[data-opens-photo]')).toHaveCount(1);
});

test('a filter that the page does not show is kept with the next change', async ({ page }) => {
    await page.goto(`${WEB_URL}/catalogo/?line=linea-dos`);
    await page.getByRole('button', { name: /^Ordenar por/ }).click();
    await page.getByRole('radio', { name: 'Nombre, A a Z' }).check();

    await expect(page).toHaveURL(/\?line=linea-dos&sort=name$/);
    await expect(page.getByRole('link', { name: /^Quitar el filtro/ })).toHaveCount(1);
});

test('without JavaScript the filters are applied with a button', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(`${WEB_URL}/catalogo/recorrido/`);

    await page.getByRole('checkbox', { name: /Línea Dos/ }).check();
    await page.getByRole('button', { name: 'Aplicar' }).click();

    await expect(page.locator('[data-opens-photo]')).toHaveCount(2);
    await context.close();
});

test('the whole catalog shows each category and becomes a list when searching', async ({
    page
}) => {
    await page.goto(`${WEB_URL}/catalogo/`);
    const group = page.getByRole('heading', { level: 2, name: 'Recorrido', exact: true });
    await expect(group).toBeVisible();

    await page.getByRole('searchbox').fill('portón del');

    await expect(group).toBeHidden();
    await expect(page.locator('[data-opens-photo]')).toHaveCount(1);
    await expect(page.locator('[data-opens-photo]')).toContainText('Recorrido');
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
