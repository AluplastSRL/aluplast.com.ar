import { expect, type Page } from '@playwright/test';
import { ADMIN_SESSION, API_URL, test } from './support.ts';

const WEB_URL = 'http://127.0.0.1:4321';

test.use({ storageState: ADMIN_SESSION });

/** Goes to the second step and completes it, always with the same person. */
async function fillDetails(page: Page, email: string): Promise<void> {
    await page.getByRole('button', { name: 'Continuar con sus datos' }).click();
    await expect(page.getByRole('heading', { name: 'Sus datos' })).toBeFocused();
    await page.getByLabel('Nombre y apellido').fill('Visita del sitio');
    await page.getByLabel('Correo electrónico').fill(email);
    await page.getByLabel('Teléfono').fill('(0345) 555-0100');
    await page.getByLabel('Localidad').fill('Concordia');
}

test('a visitor builds an order and it reaches the panel once', async ({ page }) => {
    await page.goto(`${WEB_URL}/productos/ventana-ejemplo/`);
    await page
        .getByRole('combobox', { name: 'Modelo' })
        .selectOption({ label: 'Modelo de ejemplo' });
    await page.getByLabel('Ancho (cm)').fill('150,5');
    await page.getByRole('button', { name: 'Agregar al pedido' }).click();
    await expect(page.getByText('Agregado a su pedido.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Mi pedido 1', exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Ver mi pedido y enviarlo' }).click();

    // The quantity changes and the focus stays where the person was.
    await expect(page.getByText(/Modelo de ejemplo, ancho 150,5 cm/)).toBeVisible();
    const more = page.getByRole('button', { name: 'Agregar uno de Ventana de ejemplo' });
    await more.click();
    await expect(more).toBeFocused();
    await expect(page.getByLabel('Cantidad de Ventana de ejemplo')).toHaveValue('2');
    await page.reload();
    await expect(page.getByLabel('Cantidad de Ventana de ejemplo')).toHaveValue('2');

    // Every control of the row fits in the narrowest phone.
    const size = page.viewportSize();
    await page.setViewportSize({ width: 320, height: 640 });
    const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(extra).toBe(0);
    if (size) await page.setViewportSize(size);

    // Leaving the quantity with the keyboard goes on to the next control.
    await page.getByLabel('Cantidad de Ventana de ejemplo').fill('2');
    await page.keyboard.press('Tab');
    await expect(more).toBeFocused();

    await fillDetails(page, 'visita@example.com');
    await page.getByLabel('Teléfono').fill('123');
    const send = page.getByRole('button', { name: 'Enviar el pedido' });
    await send.click();
    await expect(page.getByLabel('Teléfono')).toBeFocused();
    await page.getByLabel('Teléfono').fill('(0345) 555-0100');

    // The order arrives but its answer is lost: trying again does not duplicate it.
    await page.route(`${API_URL}/orders`, async (route) => {
        await route.fetch();
        await route.abort();
    });
    await send.click();
    await expect(page.getByRole('alert')).toContainText('No pudimos enviar su pedido');
    await page.unroute(`${API_URL}/orders`);
    await page.reload();
    await fillDetails(page, 'visita@example.com');
    await send.click();
    await expect(page.getByRole('heading', { name: 'Pedido enviado' })).toBeFocused();
    const reference = await page.locator('[data-reference]').textContent();
    expect(reference).toMatch(/^ALU-\d{4}-\d{6}$/);

    const answer = await page.request.get(`${API_URL}/admin/orders?q=visita@example.com`);
    const { items } = await answer.json();
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ reference, customerType: 'individual' });
    const detail = await page.request.get(`${API_URL}/admin/orders/${items[0].id}`);
    expect((await detail.json()).items).toMatchObject([
        {
            quantity: 2,
            configuration: { widthMm: 1505, heightMm: null },
            snapshot: {
                modelName: 'Modelo de ejemplo',
                finishes: [{ name: 'Negro de ejemplo' }]
            }
        }
    ]);

    // Another product, here or in another window, starts another order.
    const other = await page.context().newPage();
    await other.goto(`${WEB_URL}/productos/ventana-ejemplo/`);
    await other.getByRole('button', { name: 'Agregar al pedido' }).click();
    await expect(page.getByRole('heading', { name: 'Productos', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Quitar Ventana de ejemplo del pedido' }).click();
    await other.close();

    // Nothing is left in the browser: neither the products nor who asked.
    await page.reload();
    await expect(page.getByText('Su pedido está vacío.')).toBeVisible();
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('visita');
});

test('a product that is no longer offered is pointed out in the order', async ({ page }) => {
    await page.goto(`${WEB_URL}/productos/ventana-ejemplo/`);
    await page.getByRole('button', { name: 'Agregar al pedido' }).click();
    await page.evaluate(() => {
        const [line] = JSON.parse(localStorage.getItem('aluplast-pedido') ?? '[]');
        line.product.id = '11111111-1111-4111-8111-111111111111';
        localStorage.setItem('aluplast-pedido', JSON.stringify([line]));
    });
    await page.goto(`${WEB_URL}/pedido/`);
    await fillDetails(page, 'otra@example.com');
    await page.getByRole('button', { name: 'Enviar el pedido' }).click();

    await expect(page.getByText(/ya no se ofrece así/)).toBeFocused();
    await page.getByRole('button', { name: 'Quitar Ventana de ejemplo del pedido' }).click();
    await expect(page.getByText('Su pedido está vacío.')).toBeVisible();
});
