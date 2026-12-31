import { randomUUID } from 'node:crypto';
import { expect, type Page, test } from '@playwright/test';
import { ADMIN_SESSION, API_URL, PANEL_URL, PICTURE } from './support.ts';

/** What people see when something fails, and what happens with their work. */

test.use({ storageState: ADMIN_SESSION });

const nameField = (page: Page) => page.getByLabel('Nombre', { exact: true });
const title = (page: Page) => page.getByRole('heading', { level: 1 });
const NO_CONNECTION = 'No se pudo conectar. Revise su conexión e intente de nuevo.';

/** Creates something through the API, as the panel does. */
async function create({
    page,
    path,
    body
}: {
    readonly page: Page;
    readonly path: string;
    readonly body: object;
}): Promise<{ readonly id: string; readonly name: string }> {
    const slug = `falla-${randomUUID()}`;
    const response = await page.request.post(`${API_URL}/admin${path}`, {
        headers: { origin: PANEL_URL },
        data: { name: slug, slug, ...body }
    });
    expect(response.status(), await response.text()).toBe(200);
    return response.json();
}

test('the panel explains that the API does not answer and recovers', async ({ page }) => {
    await page.route(`${API_URL}/**`, (route) => route.abort());
    await page.goto(`${PANEL_URL}/catalogo/lineas/`);
    await expect(page.getByRole('alert')).toContainText(NO_CONNECTION, { timeout: 15_000 });

    await page.unroute(`${API_URL}/**`);
    await page.getByRole('button', { name: 'Intentar de nuevo' }).click();

    await expect(title(page)).toHaveText('Líneas');
    await expect(page.getByRole('table', { name: 'Líneas' }).getByRole('link')).not.toHaveCount(0);
    await expect(page.getByRole('alert')).toHaveCount(0);
});

test('an address that does not exist and an item that was deleted are explained', async ({
    page
}) => {
    await page.goto(`${PANEL_URL}/no-existe/`);
    await expect(title(page)).toHaveText('Página no encontrada');
    await page.getByRole('link', { name: 'Ir al inicio' }).click();
    await expect(title(page)).toHaveText(/^Hola/);

    await page.goto(`${PANEL_URL}/catalogo/lineas/${randomUUID()}/`);
    await expect(page.getByRole('alert')).toContainText(
        'No existe. Es posible que lo hayan borrado.'
    );
});

test('a failure while saving keeps what was typed', async ({ page }) => {
    const line = await create({ page, path: '/lines', body: {} });
    const address = `${API_URL}/admin/lines/${line.id}`;
    await page.goto(`${PANEL_URL}/catalogo/lineas/${line.id}/`);
    await nameField(page).fill('Escrito antes de la falla');
    const save = page.getByRole('button', { name: 'Guardar', exact: true });

    // Without connection.
    await page.route(address, (route) => route.abort());
    await save.click();
    await expect(page.getByRole('alert')).toContainText(NO_CONNECTION);
    await expect(nameField(page)).toHaveValue('Escrito antes de la falla');
    await page.unroute(address);

    // The API rejects one field: it is said next to it.
    await page.route(address, (route) =>
        route.request().method() === 'PATCH'
            ? route.fulfill({
                  status: 400,
                  headers: {
                      'access-control-allow-origin': PANEL_URL,
                      'access-control-allow-credentials': 'true'
                  },
                  json: {
                      error: {
                          code: 'validation_failed',
                          message: 'Invalid',
                          fields: [{ path: 'name', message: 'Rejected' }]
                      }
                  }
              })
            : route.continue()
    );
    await save.click();
    await expect(nameField(page)).toHaveAttribute('aria-invalid', 'true');
    await page.unroute(address);

    await save.click();
    await expect(title(page)).toHaveText('Escrito antes de la falla');
    await expect(page.getByRole('alert')).toHaveCount(0);
});

test('a session that ends with unsaved changes leads to the sign-in page', async ({ page }) => {
    const line = await create({ page, path: '/lines', body: {} });
    await page.goto(`${PANEL_URL}/catalogo/lineas/${line.id}/`);
    await nameField(page).fill('Escrito sin sesión');
    await page.context().clearCookies();

    await page.getByRole('button', { name: 'Guardar', exact: true }).click();

    await expect(title(page)).toHaveText('Ingresar a la administración');
    await expect(page).toHaveURL(new RegExp(`volver=.*${line.id}`));
});

test('an upload that is cut can be tried again', async ({ page }) => {
    const line = await create({ page, path: '/lines', body: {} });
    await page.goto(`${PANEL_URL}/catalogo/lineas/${line.id}/`);
    await page.getByRole('button', { name: 'Subir una imagen' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Archivo').setInputFiles(PICTURE);
    await dialog.getByLabel('Descripción').fill('Imagen de prueba');
    const send = dialog.getByRole('button', { name: 'Subir', exact: true });

    await page.route('**/local-uploads/**', (route) => route.abort());
    await send.click();
    await expect(dialog.getByRole('alert')).toContainText(NO_CONNECTION);
    await page.unroute('**/local-uploads/**');
    await send.click();

    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('img', { name: 'Imagen de prueba' })).toBeVisible();
});

test('what is in use cannot be deleted for good, and it is explained', async ({ page }) => {
    const site = 'institutional';
    const parent = await create({ page, path: '/categories', body: { site } });
    await create({ page, path: '/categories', body: { site, parentId: parent.id } });
    await page.goto(`${PANEL_URL}/catalogo/categorias/${parent.id}/`);
    const dialog = page.getByRole('alertdialog');
    await page.getByRole('button', { name: 'Eliminar', exact: true }).click();
    await dialog.getByRole('button', { name: 'Eliminar' }).click();
    await expect(dialog).toHaveCount(0);
    await page.goto(`${PANEL_URL}/catalogo/categorias/${parent.id}/`);

    await page.getByRole('button', { name: 'Borrar definitivamente' }).click();
    await dialog.getByRole('button', { name: 'Borrar definitivamente' }).click();

    await expect(dialog.getByRole('alert')).toHaveText(
        'No se puede borrar porque todavía se usa en otra parte.'
    );
    await dialog.getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.getByRole('button', { name: 'Restaurar' })).toBeVisible();
});
