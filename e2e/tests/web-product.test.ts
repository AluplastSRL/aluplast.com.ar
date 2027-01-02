import { type APIRequestContext, expect } from '@playwright/test';
import { ADMIN_SESSION, send, test, upload } from './support.ts';

const WEB_URL = 'http://127.0.0.1:4321';

test.use({ storageState: ADMIN_SESSION });

interface Piece {
    readonly request: APIRequestContext;
    readonly categoryId: string;
    readonly name: string;
    readonly slug: string;
    readonly lineId?: string;
    readonly finishIds?: readonly string[];
    readonly models?: readonly object[];
    readonly mediaIds?: readonly string[];
}

async function publishNew(request: APIRequestContext, path: string, data: object) {
    const item = await send({ request, path, data });
    await send({ request, path: `${path}/${item.id}/publish` });
    return item.id as string;
}

/** Creates a product with its parts and shows it in the site. */
async function publishPiece({
    request,
    categoryId,
    name,
    slug,
    lineId,
    finishIds = [],
    models = [],
    mediaIds = []
}: Piece): Promise<void> {
    const { id } = await send({ request, path: 'products', data: { name } });
    const path = `products/${id}`;
    if (lineId) await send({ request, path: `${path}/lines`, data: { lineId } });
    for (const data of models) await send({ request, path: `${path}/models`, data });
    const finishes = finishIds.map((finishId) => ({ finishId, productLineId: null }));
    await send({ request, method: 'put', path: `${path}/finishes`, data: { finishes } });
    const media = mediaIds.map((mediaId) => ({ mediaId, role: 'gallery' }));
    await send({ request, method: 'put', path: `${path}/media`, data: { media } });
    await send({
        request,
        path: `${path}/publications`,
        data: { site: 'institutional', slug, categoryIds: [categoryId] }
    });
    await send({ request, path: `${path}/publications/institutional/publish` });
}

test('the structure and the fabric of a piece lead to the product that has them', async ({
    page
}) => {
    const { request } = page;
    const categoryId = await publishNew(request, 'categories', {
        site: 'institutional',
        name: 'Juegos',
        slug: 'juegos'
    });
    const lineId = await publishNew(request, 'lines', { name: 'Cubo', slug: 'cubo' });
    const finish = (kind: string, name: string, slug: string) =>
        publishNew(request, 'finishes', { kind, name, slug, colorHex: '#123456' });
    const [grey, black, linen, wool] = [
        await finish('structure', 'Gris de juego', 'gris-de-juego'),
        await finish('structure', 'Negro de juego', 'negro-de-juego'),
        await finish('fabric', 'Lino', 'lino'),
        await finish('fabric', 'Lana', 'lana')
    ];
    const shared = { request, categoryId, lineId };
    await publishPiece({
        ...shared,
        name: 'Cubo gris y lino',
        slug: 'cubo-gris-lino',
        finishIds: [grey, linen]
    });
    await publishPiece({
        ...shared,
        name: 'Cubo negro y lana',
        slug: 'cubo-negro-lana',
        finishIds: [black, wool]
    });

    await page.goto(`${WEB_URL}/productos/cubo-gris-lino/`);
    await page.evaluate(() => document.body.setAttribute('data-same-page', ''));
    await page.getByRole('button', { name: 'Uno más' }).click();
    await expect(page.getByRole('radio', { name: 'Lana (a consultar)' })).toBeVisible();

    // Nobody published that pair, so it can only be asked for.
    await page.getByRole('radio', { name: 'Negro de juego' }).check();
    await expect(page.getByText('Esta combinación no está en el catálogo')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Consultar esta combinación' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cubo gris y lino');

    // This one is another product, which takes the place of the first without loading the page.
    let answer = () => {};
    const isAsked = new Promise<void>((resolve) => {
        answer = resolve;
    });
    await page.route('**/cubo-negro-lana/', async (route) => {
        await isAsked;
        await route.continue();
    });
    await page.getByRole('radio', { name: 'Lana', exact: true }).check();
    // Until it arrives, the page would add the previous one.
    await page.getByRole('button', { name: 'Agregar al pedido' }).click();
    await expect(page.getByText('estamos buscando esa combinación')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ver mi pedido y enviarlo' })).toBeHidden();
    answer();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cubo negro y lana');
    await expect(page).toHaveURL(/\/productos\/cubo-negro-lana\/$/);
    await expect(page).toHaveTitle(/Cubo negro y lana/);
    await expect(page.locator('body')).toHaveAttribute('data-same-page');
    await expect(page.getByRole('radio', { name: 'Lana', exact: true })).toBeFocused();
    await expect(page.getByLabel('Cantidad')).toHaveValue('2');
    await page.getByRole('button', { name: 'Agregar al pedido' }).click();
    await page.getByRole('link', { name: 'Ver mi pedido y enviarlo' }).click();
    await expect(page.getByLabel('Cantidad de Cubo negro y lana')).toHaveValue('2');

    await page.goBack();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cubo negro y lana');
    await page.goBack();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cubo gris y lino');
});

test('the models that fit are marked, and the photos are seen whole', async ({ page }) => {
    const { request } = page;
    const categoryId = await publishNew(request, 'categories', {
        site: 'institutional',
        name: 'Boxes',
        slug: 'boxes'
    });
    const width = (min: number, max: number) => ({
        measures: [{ kind: 'range', label: 'Ancho', min, max, unit: 'mm' }]
    });
    const mediaIds = [
        await upload({ request, altText: 'Box de frente' }),
        await upload({ request, altText: 'Box de costado' })
    ];
    await publishPiece({
        request,
        categoryId,
        name: 'Box del recorrido',
        slug: 'box-del-recorrido',
        models: [
            { name: 'Box angosto', ...width(500, 700) },
            { name: 'Box ancho', ...width(700, 1600) }
        ],
        mediaIds
    });

    await page.goto(`${WEB_URL}/productos/box-del-recorrido/`);
    const space = page.getByLabel('Ancho de su espacio en centímetros');
    await space.fill('120');
    await expect(page.getByText('Entra 1 modelo en 120 cm.')).toBeVisible();
    await expect(page.getByLabel('Ancho (cm)')).toHaveValue('120');
    await page.getByRole('button', { name: 'Elegir Box ancho' }).click();
    await expect(page.getByRole('link', { name: /Box ancho/ })).toBeVisible();

    // The form is no longer on the screen, and the product can still be added.
    const bar = page.getByRole('navigation', { name: 'Partes de la página' });
    await page.getByRole('button', { name: 'Elegido Box ancho' }).scrollIntoViewIfNeeded();
    await expect(bar).toBeVisible();

    await page.evaluate(() => scrollTo(0, 0));
    await expect(bar).toBeHidden();
    await page.getByRole('button', { name: 'Ver en pantalla completa' }).click();
    const viewer = page.getByRole('dialog', { name: 'Fotos de Box del recorrido' });
    await expect(viewer.getByRole('img', { name: 'Box de frente' })).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(viewer.getByRole('img', { name: 'Box de costado' })).toBeVisible();
    await expect(viewer.getByText('2 / 2')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(viewer).toBeHidden();
    await expect(page.getByRole('img', { name: 'Box de costado' })).toBeVisible();

    // A width that no model has is said, and leaving it empty asks again.
    await space.fill('30');
    await expect(page.getByText('Ningún modelo estándar entra en 30 cm.')).toBeVisible();
    await space.fill('');
    await expect(page.getByText('Le marcamos los que entran.')).toBeVisible();
});

test('a combination without a line only offers the colors of every line', async ({ page }) => {
    const { request } = page;
    const lineId = await publishNew(request, 'lines', { name: 'Única', slug: 'unica' });
    const [common, own] = [
        await publishNew(request, 'finishes', {
            kind: 'structure',
            name: 'Común',
            slug: 'comun'
        }),
        await publishNew(request, 'finishes', {
            kind: 'structure',
            name: 'De la línea',
            slug: 'de-la-linea'
        })
    ];
    const categoryId = await publishNew(request, 'categories', {
        site: 'institutional',
        name: 'Paneles',
        slug: 'paneles'
    });
    const { id } = await send({ request, path: 'products', data: { name: 'Panel único' } });
    const path = `products/${id}`;
    const { lines } = await send({ request, path: `${path}/lines`, data: { lineId } });
    await send({
        request,
        method: 'put',
        path: `${path}/finishes`,
        data: {
            finishes: [
                { finishId: common, productLineId: null },
                { finishId: own, productLineId: lines[0].id }
            ]
        }
    });
    await send({
        request,
        path: `${path}/variants`,
        data: { name: 'Estándar', productLineId: null, availability: 'consult_only', finishIds: [] }
    });
    await send({
        request,
        path: `${path}/publications`,
        data: { site: 'institutional', slug: 'panel-unico', categoryIds: [categoryId] }
    });
    await send({ request, path: `${path}/publications/institutional/publish` });

    await page.goto(`${WEB_URL}/productos/panel-unico/`);
    await expect(page.getByRole('radio', { name: 'Común' })).toBeVisible();
    await expect(page.getByRole('radio', { name: 'De la línea' })).toBeHidden();
});

test('on a phone the product can be added from any part of the page', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${WEB_URL}/productos/box-del-recorrido/`);
    const add = page.getByRole('button', { name: 'Agregar al pedido' });

    // One of them at a time: the one of the bar or the one of the form.
    await expect(add).toHaveCount(2);
    await page.getByLabel('Cantidad').scrollIntoViewIfNeeded();
    await expect(add).toHaveCount(1);
    await page.getByRole('heading', { name: 'Elija su modelo' }).scrollIntoViewIfNeeded();
    await page.evaluate(() => scrollBy(0, 800));
    await expect(add).toHaveCount(2);
    await add.last().click();
    await expect(page.getByRole('link', { name: 'Mi pedido 1', exact: true })).toBeVisible();

    const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(extra).toBe(0);
});
