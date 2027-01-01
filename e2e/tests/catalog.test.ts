import { expect, type Page } from '@playwright/test';
import { ADMIN_SESSION, API_URL, PANEL_URL, PICTURE, test } from './support.ts';

test.use({ storageState: ADMIN_SESSION });

const nameField = (page: Page) => page.getByLabel('Nombre', { exact: true });
const addressField = (page: Page) => page.getByLabel('Dirección', { exact: true });
const title = (page: Page) => page.getByRole('heading', { level: 1 });
const save = (page: Page) => page.getByRole('button', { name: 'Guardar', exact: true }).click();

/** Adds an option in the window of an attribute. */
async function addOption({ page, name }: { readonly page: Page; readonly name: string }) {
    await page.getByRole('button', { name: 'Agregar una opción' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Nombre', { exact: true }).fill(name);
    await dialog.getByLabel('Nombre en la dirección').focus();
    await dialog.getByRole('button', { name: 'Guardar' }).click();
    await expect(dialog).toHaveCount(0);
}

test('everything that a product needs is loaded and published', async ({ page, request }) => {
    test.setTimeout(60_000);
    await page.goto(`${PANEL_URL}/catalogo/atributos/`);

    // An attribute with its options, sorted with the keyboard and by dragging.
    await page.getByRole('button', { name: 'Nuevo atributo' }).click();
    await nameField(page).fill('Apertura de prueba');
    await page.getByLabel('Nombre en la dirección').focus();
    await expect(page.getByLabel('Nombre en la dirección')).toHaveValue('apertura-de-prueba');
    await save(page);
    await expect(title(page)).toHaveText('Apertura de prueba');
    await expect(page).toHaveURL(/atributos\/[\da-f-]{36}\/$/);
    for (const name of ['Uno', 'Dos', 'Tres']) await addOption({ page, name });
    const options = page.getByRole('list', { name: 'Opciones' }).getByRole('listitem');
    await expect(options).toHaveText(['Uno', 'Dos', 'Tres']);
    const up = page.getByRole('button', { name: 'Subir Tres' });
    await up.focus();
    await page.keyboard.press('Enter');
    await expect(options).toHaveText(['Uno', 'Tres', 'Dos']);
    await expect(up).toBeFocused();
    // Near the edge, the page would scroll by itself while the row moves.
    await options.first().evaluate((row) => row.scrollIntoView({ block: 'center' }));
    const handle = options.first().locator('span[aria-hidden]').first();
    const [from, to] = [await handle.boundingBox(), await options.nth(2).boundingBox()];
    if (from === null || to === null) throw new Error('The options are not visible');
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(from.x + 10, from.y + 30, { steps: 5 });
    // What moves only goes up and down, and never leaves its list.
    await page.mouse.move(from.x + 300, to.y + to.height + 200, { steps: 10 });
    const dragged = await page.locator('[data-dnd-dragging]').boundingBox();
    expect(Math.abs((dragged?.x ?? Number.NaN) - to.x)).toBeLessThan(2);
    expect(dragged?.y ?? Number.NaN).toBeLessThan(to.y + to.height);
    // The others make room a moment later, and only then it can be dropped.
    await expect
        .poll(async () => (await options.filter({ hasText: 'Tres' }).boundingBox())?.y)
        .toBeLessThan(from.y + from.height);
    await page.mouse.up();
    await expect(options).toHaveText(['Tres', 'Dos', 'Uno']);
    await expect(page.getByText('Uno: posición 3 de 3')).toBeAttached();

    // Two quick moves are both saved.
    const orders: string[] = [];
    page.on('requestfinished', (sent) => {
        if (sent.url().endsWith('/reorder')) orders.push(sent.url());
    });
    await page.getByRole('button', { name: 'Bajar Tres' }).focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await expect(options).toHaveText(['Dos', 'Uno', 'Tres']);
    await expect(page.getByText('Tres: posición 3 de 3')).toBeAttached();
    await expect.poll(() => orders.length).toBeGreaterThanOrEqual(2);
    await page.reload();
    await expect(options).toHaveText(['Dos', 'Uno', 'Tres']);

    // A category inside another one, with its picture, its text and its filters.
    await page.getByRole('link', { name: 'Categorías' }).click();
    await page.getByRole('button', { name: 'Nueva categoría' }).click();
    await save(page);
    await expect(nameField(page)).toHaveAccessibleDescription('Complete este campo.');
    await nameField(page).fill('Puertas de prueba');
    await addressField(page).fill('Con Espacios');
    await save(page);
    await expect(addressField(page)).toHaveAccessibleDescription(/Use minúsculas/);
    await addressField(page).fill('ventanas-ejemplo');
    await page.getByLabel('Dentro de').selectOption({ label: 'Aberturas de ejemplo' });
    await page.getByRole('textbox', { name: 'Descripción' }).click();
    await page.keyboard.type('Muy ');
    await page.getByRole('button', { name: 'Negrita' }).click();
    await page.keyboard.type('resistentes');
    await page.getByRole('button', { name: 'Subir una imagen' }).click();
    const upload = page.getByRole('dialog');
    await upload.getByLabel('Archivo').setInputFiles({ ...PICTURE, mimeType: 'text/plain' });
    await upload.getByRole('button', { name: 'Subir', exact: true }).click();
    await expect(upload.getByLabel('Archivo')).toHaveAccessibleDescription(/formato no sirve/);
    await upload.getByLabel('Archivo').setInputFiles(PICTURE);
    await upload.getByLabel('Descripción').fill('Puerta blanca');
    await upload.getByRole('button', { name: 'Subir', exact: true }).click();
    await expect(page.getByRole('img', { name: 'Puerta blanca' })).toBeVisible();
    await save(page);
    await expect(page.getByText(/Ya hay otra con esa dirección/)).toBeVisible();
    await addressField(page).fill('puertas-de-prueba');
    await save(page);
    await expect(title(page)).toHaveText('Puertas de prueba');
    await page.getByLabel('Agregar un filtro').selectOption({ label: 'Apertura de prueba' });
    await page.getByRole('button', { name: 'Guardar los filtros' }).click();
    await expect(page.getByText('Se guardaron los filtros').first()).toBeVisible();
    await page.getByRole('button', { name: 'Publicar', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Guardar y publicar cambios' })).toBeDisabled();

    const list = await request.get(`${API_URL}/sites/institutional/categories`);
    const { items } = await list.json();
    const category = items.find(({ slug }: { slug: string }) => slug === 'puertas-de-prueba');
    expect(category).toMatchObject({
        description: 'Muy **resistentes**',
        cover: { width: 1, height: 1, altText: 'Puerta blanca' }
    });
    expect((await request.get(category.cover.url)).status()).toBe(200);

    // Leaving with changes asks first. What is published changes when it is saved.
    await nameField(page).fill('Puertas nuevas');
    await page.getByRole('link', { name: 'Volver a categorías' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar' }).click();
    await page.getByRole('button', { name: 'Guardar y publicar cambios' }).click();
    await expect(title(page)).toHaveText('Puertas nuevas');
    await expect(addressField(page)).toHaveValue('puertas-de-prueba');

    // The order is chosen for each level. The new ones start at the end.
    await page.getByRole('link', { name: 'Volver a categorías' }).click();
    const rows = page.getByRole('table', { name: 'Categorías' }).getByRole('link');
    await expect(rows.nth(2)).toHaveText('Puertas nuevas');
    await page.getByRole('button', { name: 'Ordenar' }).click();
    const sorting = page.getByRole('dialog');
    await sorting.getByRole('button', { name: 'Subir Puertas nuevas' }).click();
    await sorting.getByRole('button', { name: 'Guardar el orden' }).click();
    await expect(sorting).toHaveCount(0);
    await expect(rows.nth(1)).toHaveText('Puertas nuevas');

    // Trash: deleted, restored hidden and deleted for good.
    const row = rows.filter({ hasText: 'Puertas nuevas' });
    await page.getByRole('button', { name: 'Acciones de Puertas nuevas' }).click();
    await page.getByRole('menuitem', { name: 'Eliminar' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Eliminar' }).click();
    await expect(row).toHaveCount(0);
    await page.getByLabel('Estado').selectOption('trash');
    await row.click();
    await expect(nameField(page)).toBeDisabled();
    await page.getByRole('button', { name: 'Restaurar' }).click();
    await expect(page.getByText('Archivado', { exact: true })).toBeVisible();
    await expect(nameField(page)).toBeEnabled();
    await page.getByRole('button', { name: 'Eliminar' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Eliminar' }).click();
    await page.getByRole('button', { name: 'Borrar definitivamente' }).click();
    const purge = page.getByRole('alertdialog');
    await purge.getByRole('button', { name: 'Borrar definitivamente' }).click();
    await expect(title(page)).toHaveText('Categorías');
    await expect(row).toHaveCount(0);

    // A line and a fabric.
    await page.getByRole('link', { name: 'Líneas' }).click();
    await page.getByRole('button', { name: 'Nueva línea' }).click();
    await page.getByLabel('Prestación').selectOption('high');
    await nameField(page).fill('Línea de prueba');
    await page.keyboard.press('Enter');
    await expect(title(page)).toHaveText('Línea de prueba');
    await expect(page.getByLabel('Prestación')).toHaveValue('high');
    await page.getByRole('link', { name: 'Colores y telas' }).click();
    await page.getByRole('button', { name: 'Nuevo color o tela' }).click();
    await nameField(page).fill('Tela de prueba');
    await page.getByLabel('Tipo').selectOption('fabric');
    const color = page.getByLabel('Color aproximado', { exact: true });
    await color.fill('rojo');
    await page.getByRole('button', { name: 'Agregar un detalle' }).click();
    await save(page);
    const detail = page.getByLabel('Detalle 1', { exact: true });
    await expect(detail).toHaveAccessibleDescription('Complete este campo.');
    await expect(color).toHaveAccessibleDescription(/#1a2b3c/);
    await detail.fill('Lavable');
    await color.fill('#aa3322');
    await save(page);
    await expect(title(page)).toHaveText('Tela de prueba');
    await page.reload();
    await expect(detail).toHaveValue('Lavable');
    await expect(page.getByLabel('Tipo')).toBeDisabled();
});
