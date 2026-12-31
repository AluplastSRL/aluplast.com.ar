import { expect, type Page } from '@playwright/test';
import { ADMIN_SESSION, API_URL, PANEL_URL, PICTURE, test } from './support.ts';

test.use({ storageState: ADMIN_SESSION });

const title = (page: Page) => page.getByRole('heading', { level: 1 });
const tab = (page: Page, name: string) => page.getByRole('tab', { name });
const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** Sends a change as another person would do from another computer. */
async function sendFromElsewhere({
    page,
    method,
    path,
    body
}: {
    readonly page: Page;
    readonly method: 'post' | 'put';
    readonly path: string;
    readonly body: object;
}) {
    const response = await page.request[method](`${API_URL}/admin${path}`, {
        data: body,
        headers: { origin: PANEL_URL }
    });
    expect(response.status()).toBe(200);
    return response.json();
}

test('a product is loaded completely and published in each site', async ({ page, request }) => {
    test.setTimeout(90_000);
    const attribute = await sendFromElsewhere({
        page,
        method: 'post',
        path: '/attributes',
        body: { key: 'hojas-de-prueba', name: 'Hojas de prueba', type: 'number' }
    });
    await page.goto(`${PANEL_URL}/catalogo/productos/`);

    // The common data comes first. Without a name there is no product.
    await button(page, 'Nuevo producto').click();
    await button(page, 'Guardar').click();
    await expect(page.getByLabel('Nombre')).toHaveAccessibleDescription('Complete este campo.');
    await page.getByLabel('Nombre').fill('Puerta de prueba');
    await button(page, 'Guardar').click();
    await expect(title(page)).toHaveText('Puerta de prueba');
    await expect(page).toHaveURL(/productos\/[\da-f-]{36}\/$/);
    const id = page.url().split('/').at(-2);

    // Numbers are read as they are written in Argentina, and never guessed.
    await page.getByLabel('Mostrar el precio').check();
    await button(page, 'Agregar un beneficio').click();
    await page.getByLabel('Texto', { exact: true }).fill('Aísla del ruido');
    await button(page, 'Agregar un grupo').click();
    await button(page, 'Agregar una medida').click();
    await page.getByLabel('Qué se mide').fill('Ancho');
    const from = page.getByLabel('Desde', { exact: true });
    const to = page.getByLabel('Hasta', { exact: true });
    await from.fill('1.500');
    await to.fill('mil');
    await button(page, 'Guardar').click();
    await expect(page.getByText('Hay datos para revisar.')).toBeVisible();
    await expect(to).toHaveAccessibleDescription(/Escriba un número/);
    await to.fill('900');
    await expect(from).toHaveValue('1500');
    await expect(to).toHaveAccessibleDescription('No puede ser menor que el mínimo.');
    await to.fill('2000,5');

    // What is written stays when looking at another tab, which says that it is not saved.
    await tab(page, 'Modelos').click();
    await expect(tab(page, 'General')).toHaveAccessibleName(/sin guardar/);
    await expect(button(page, 'Eliminar')).toBeDisabled();
    await page.getByRole('link', { name: 'Volver a productos' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar' }).click();
    await tab(page, 'General').click();
    await button(page, 'Guardar').click();
    await expect(tab(page, 'General')).not.toHaveAccessibleName(/sin guardar/);

    // Lines and colors.
    await tab(page, 'Líneas y colores').click();
    await button(page, 'Agregar una línea').click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Línea', { exact: true }).selectOption({ label: 'Línea de ejemplo' });
    await dialog.getByRole('button', { name: 'Guardar' }).click();
    await expect(dialog).toHaveCount(0);
    await page.getByLabel('Dónde se ofrecen').selectOption({ label: 'Solo en Línea de ejemplo' });
    await page.getByLabel('Negro de ejemplo').check();
    await region(page, 'Colores y telas').getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Se guardaron los colores').first()).toBeVisible();

    // Models, with the new ones at the end.
    await tab(page, 'Modelos').click();
    for (const name of ['Simple', 'Doble']) {
        await button(page, 'Agregar un modelo').click();
        await dialog.getByLabel('Nombre').fill(name);
        await dialog.getByRole('button', { name: 'Agregar una medida' }).click();
        await dialog.getByLabel('Qué se mide').fill('Alto');
        await dialog.getByLabel('Cómo se indica').selectOption({ label: 'Valores fijos' });
        await dialog.getByLabel('Valores').fill('60; 70,5');
        await dialog.getByLabel('Unidad').selectOption('cm');
        await dialog.getByRole('button', { name: 'Guardar' }).click();
        await expect(dialog).toHaveCount(0);
    }
    const models = page.getByRole('list', { name: 'Modelos' }).getByRole('listitem');
    await expect(models).toHaveText(['SimpleAlto: 60; 70,5 cm', 'DobleAlto: 60; 70,5 cm']);
    await button(page, 'Subir Doble').click();
    await expect(models.first()).toContainText('Doble');

    // Only the colors of the line can be chosen for a variant.
    await tab(page, 'Variantes').click();
    await button(page, 'Agregar una variante').click();
    await expect(dialog.getByLabel('Disponibilidad')).toBeVisible();
    await expect(dialog.getByLabel('Estructura')).toHaveCount(0);
    await dialog.getByLabel('Línea', { exact: true }).selectOption({ label: 'Línea de ejemplo' });
    await dialog.getByLabel('Estructura').selectOption({ label: 'Negro de ejemplo' });
    await dialog.getByLabel('Disponibilidad').selectOption({ label: 'Disponible' });
    const price = dialog.getByLabel('Precio', { exact: true });
    await price.fill('150.000,505');
    await dialog.getByRole('button', { name: 'Guardar' }).click();
    await expect(price).toHaveAccessibleDescription(/hasta 2 decimales/);
    await price.fill('150000.5');
    await dialog.getByRole('button', { name: 'Guardar' }).click();
    await expect(dialog).toHaveCount(0);
    const variant = page.getByRole('list', { name: 'Variantes y precios' }).getByRole('listitem');
    await expect(variant).toContainText('Línea de ejemplo, Negro de ejemplo');
    await expect(variant).toContainText('150.000,50');
    await button(page, 'Editar Línea de ejemplo, Negro de ejemplo').click();
    await expect(price).toHaveValue('150.000,5');
    await dialog.getByLabel('Moneda').selectOption('USD');
    await dialog.getByRole('button', { name: 'Guardar' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(variant).toContainText('US');

    // Two photos at once. The second one becomes the cover and belongs to the line.
    await tab(page, 'Archivos').click();
    await button(page, 'Subir a Galería').click();
    await dialog.getByLabel('Archivos').setInputFiles([
        { ...PICTURE, name: 'una.png' },
        { ...PICTURE, name: 'otra.png' }
    ]);
    // Every photo has to be described before it is sent.
    await dialog.getByLabel('Descripción de una.png').fill('Puerta cerrada');
    await dialog.getByRole('button', { name: 'Subir', exact: true }).click();
    const second = dialog.getByLabel('Descripción de otra.png');
    await expect(second).toHaveAccessibleDescription(/Describa la foto/);
    await second.fill('Puerta');
    await dialog.getByRole('button', { name: 'Subir', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    const photos = page.getByRole('list', { name: 'Galería' }).getByRole('listitem');
    await expect(photos).toHaveCount(2);
    await button(page, 'Describir Puerta').click();
    await dialog.getByLabel('Descripción').fill('Puerta abierta');
    await dialog.getByRole('button', { name: 'Guardar la descripción' }).click();
    await button(page, 'Subir Puerta abierta').click();
    await expect(photos.first()).toContainText('Puerta abierta');
    await button(page, 'A qué corresponde Puerta abierta').click();
    await dialog.getByLabel('Corresponde a').selectOption({ label: 'Línea Línea de ejemplo' });
    await dialog.getByRole('button', { name: 'Aceptar' }).click();
    await region(page, 'Videos de funcionamiento')
        .getByRole('button', { name: 'Agregar de YouTube' })
        .click();
    await dialog.getByLabel('Dirección del video').fill('https://youtu.be/abcdefghijk?t=3');
    await dialog.getByLabel('Título').fill('Cómo se abre');
    await dialog.getByRole('button', { name: 'Agregar' }).click();
    await expect(dialog).toHaveCount(0);
    await button(page, 'Guardar').click();
    await expect(page.getByText('Se guardaron los archivos').first()).toBeVisible();

    await tab(page, 'Filtros').click();
    await page.getByLabel('Hojas de prueba').fill('2');
    await button(page, 'Guardar').click();
    await expect(page.getByText('Se guardaron los filtros').first()).toBeVisible();

    // A list that another person changed is not replaced without saying it.
    await tab(page, 'Relacionados').click();
    await button(page, 'Agregar a Recomendados').click();
    await dialog.getByLabel('Buscar un producto').fill('sillon');
    await dialog.getByRole('button', { name: 'Sillón de ejemplo' }).click();
    const { items } = await (await page.request.get(`${API_URL}/admin/products?q=Ventana`)).json();
    const relations = [{ relatedProductId: items[0].id, kind: 'compatible' }];
    await sendFromElsewhere({
        page,
        method: 'put',
        path: `/products/${id}/relations`,
        body: { relations }
    });
    await button(page, 'Guardar').click();
    await expect(page.getByText(/Otra persona cambió esta lista/)).toBeVisible();
    await button(page, 'Descartar los cambios').click();
    await expect(region(page, 'Compatibles')).toContainText('Ventana de ejemplo');
    await button(page, 'Agregar a Recomendados').click();
    await dialog.getByRole('button', { name: 'Sillón de ejemplo' }).click();
    await button(page, 'Guardar').click();
    await expect(page.getByText('Se guardaron los productos relacionados').first()).toBeVisible();

    // Each site has its own address, categories and state.
    await tab(page, 'Sitios').click();
    const places = [
        { site: 'Aluplast Aberturas', category: 'Aberturas de ejemplo › Ventanas de ejemplo' },
        { site: 'Aluplast Design', category: 'Sillones de ejemplo' }
    ];
    for (const { site, category } of places) {
        const card = region(page, site);
        await card.getByRole('button', { name: 'Agregar a este sitio' }).click();
        await expect(card.getByLabel('Dirección', { exact: true })).toHaveValue('puerta-de-prueba');
        await card.getByLabel('Agregar una categoría').selectOption({ label: category });
        await card.getByRole('button', { name: 'Agregar sin publicar' }).click();
        await expect(card.getByText('Borrador', { exact: true })).toBeVisible();
        await card.getByRole('button', { name: `Publicar en ${site}` }).click();
        await expect(card.getByText('Publicado', { exact: true })).toBeVisible();
    }

    const read = async (site: string) =>
        (await request.get(`${API_URL}/sites/${site}/products/puerta-de-prueba`)).json();
    const [published, inDesign] = [await read('institutional'), await read('design')];
    expect(published).toMatchObject({
        features: [{ title: null, text: 'Aísla del ruido' }],
        specifications: [{ measures: [{ label: 'Ancho', min: 1500, max: 2000.5, unit: 'mm' }] }],
        categories: [{ name: 'Ventanas de ejemplo' }],
        lines: [{ name: 'Línea de ejemplo' }],
        models: [{ name: 'Doble', measures: [{ values: [60, 70.5], unit: 'cm' }] }, {}],
        variants: [{ price: { amount: 15_000_050, currency: 'USD' }, taxIncluded: null }],
        attributes: [{ key: attribute.key, values: [2] }],
        media: [
            { role: 'gallery', media: { altText: 'Puerta abierta' } },
            { role: 'gallery', lineId: null },
            { role: 'operation_video', media: { provider: 'youtube' } }
        ],
        related: [{ kind: 'compatible' }]
    });
    expect(published.media[0].lineId).toBe(published.lines[0].id);
    expect(inDesign).toMatchObject({
        categories: [{ name: 'Sillones de ejemplo' }],
        related: [{ kind: 'recommended' }]
    });

    // A color that a variant uses cannot stop being offered.
    await tab(page, 'Líneas y colores').click();
    await page.getByLabel('Dónde se ofrecen').selectOption({ label: 'Solo en Línea de ejemplo' });
    const colors = region(page, 'Colores y telas');
    await colors.getByRole('checkbox', { name: 'Negro de ejemplo' }).uncheck();
    await expect(colors.getByRole('status')).toContainText(
        'cambie antes estas variantes: Línea de ejemplo, Negro de ejemplo'
    );
    await expect(colors.getByRole('button', { name: /^Guardar/ })).toBeDisabled();
    await colors.getByRole('button', { name: 'Descartar los cambios' }).click();
    await expect(colors.getByRole('status')).toHaveCount(0);

    // Removing the line needs moving its variants first, and takes its photo with it.
    await tab(page, 'Líneas y colores').click();
    await button(page, 'Quitar Línea de ejemplo').click();
    const confirm = page.getByRole('alertdialog');
    await confirm.getByRole('button', { name: 'Quitar' }).click();
    await expect(confirm.getByText(/Hay variantes que usan esta línea/)).toBeVisible();
    await confirm.getByRole('button', { name: 'Cancelar' }).click();
    await tab(page, 'Variantes').click();
    await button(page, 'Quitar Línea de ejemplo, Negro de ejemplo').click();
    await confirm.getByRole('button', { name: 'Quitar' }).click();
    await expect(confirm).toHaveCount(0);
    await tab(page, 'Líneas y colores').click();
    await button(page, 'Quitar Línea de ejemplo').click();
    await confirm.getByRole('button', { name: 'Quitar' }).click();
    await expect(page.getByText('No se ofrece por líneas.')).toBeVisible();
    await tab(page, 'Archivos').click();
    await expect(photos).toHaveCount(1);

    // Hidden in one site, and then in both from the list.
    await tab(page, 'Sitios').click();
    await button(page, 'Archivar en Aluplast Design').click();
    await confirm.getByRole('button', { name: 'Archivar' }).click();
    await expect(button(page, 'Quitar de Aluplast Design')).toBeVisible();
    const hidden = await request.get(`${API_URL}/sites/design/products/puerta-de-prueba`);
    expect(hidden.status()).toBe(404);
    await page.getByRole('link', { name: 'Volver a productos' }).click();
    await page.getByRole('radio', { name: 'Aluplast Aberturas' }).check();
    await page.getByLabel('Buscar').fill('puerta de');
    const row = page.getByRole('row').filter({ hasText: 'Puerta de prueba' });
    await expect(row).toContainText('Aluplast Aberturas: Publicado');
    await expect(row).toContainText('Aluplast Design: Archivado');
    await button(page, 'Acciones de Puerta de prueba').click();
    await page.getByRole('menuitem', { name: 'Eliminar' }).click();
    await confirm.getByRole('button', { name: 'Eliminar' }).click();
    await expect(row).toHaveCount(0);
    await page.getByLabel('Estado').selectOption('trash');
    await row.getByRole('link').click();
    await expect(page.getByLabel('Nombre')).toBeDisabled();
    await expect(tab(page, 'Variantes')).toHaveCount(0);
    await button(page, 'Restaurar').click();
    await expect(page.getByText('Aluplast Aberturas: Archivado')).toBeVisible();
    await expect(page.getByLabel('Nombre')).toBeEnabled();
});
