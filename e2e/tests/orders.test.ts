import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { type APIRequestContext, expect, test } from '@playwright/test';
import { ADMIN, fillSignIn, PANEL_URL } from './support.ts';

const API_URL = 'http://127.0.0.1:4324/api/v1';

/** Sends an order of the fictional armchair, as its site does. */
async function sendOrder({
    request,
    name
}: {
    readonly request: APIRequestContext;
    readonly name: string;
}): Promise<string> {
    const list = await request.get(`${API_URL}/sites/design/products`);
    const { items } = await list.json();
    const detail = await request.get(`${API_URL}/sites/design/products/${items[0].slug}`);
    const product = await detail.json();
    const response = await request.post(`${API_URL}/orders`, {
        data: {
            site: 'design',
            idempotencyKey: randomUUID(),
            customer: {
                name,
                email: 'cliente@example.com',
                phone: '+54 345 555-0100',
                locality: 'Localidad de prueba',
                type: 'individual'
            },
            items: [{ productId: product.id, variantId: product.variants[0].id, quantity: 2 }],
            message: 'Primera línea\nSegunda línea'
        }
    });
    expect(response.status(), await response.text()).toBe(200);
    return (await response.json()).reference;
}

test('an order is taken, followed, closed and exported', async ({ page, request }) => {
    const reference = await sendOrder({ request, name: 'Clienta Ficticia' });
    const other = await sendOrder({ request, name: 'Otro Ficticio' });
    await page.goto(`${PANEL_URL}/`);
    await fillSignIn({ page, ...ADMIN });

    // The home shows what is waiting and opens it.
    await expect(page.getByRole('heading', { name: 'Pedidos nuevos (2)' })).toBeVisible();
    await page.getByRole('link', { name: reference }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(reference);
    await expect(page.getByText('$ 246.912,00')).toBeVisible();
    await expect(page.getByRole('link', { name: '+54 345 555-0100' })).toHaveAttribute(
        'href',
        'tel:+543455550100'
    );

    // Two people take it: the second one is told and sees how it was left.
    const late = await page.context().newPage();
    await late.goto(page.url());
    await expect(late.getByRole('button', { name: 'Tomar el pedido' })).toBeVisible();
    await page.getByRole('button', { name: 'Tomar el pedido' }).click();
    await expect(page.getByText('El pedido quedó a su cargo.').first()).toBeVisible();
    await late.getByRole('button', { name: 'Tomar el pedido' }).click();
    await expect(late.getByText('Otra persona cambió este pedido.').first()).toBeVisible();
    await expect(late.getByRole('button', { name: 'Cerrar el pedido' })).toBeVisible();
    await late.close();

    // Follow-up.
    await page.getByRole('button', { name: 'Agregar la nota' }).click();
    const note = page.getByLabel('Agregar una nota');
    await expect(note).toHaveAccessibleDescription(/Complete este campo/);
    await note.fill('Llamar el lunes');
    await page.getByRole('button', { name: 'Agregar la nota' }).click();
    await expect(page.getByRole('listitem').filter({ hasText: 'Llamar el lunes' })).toBeVisible();
    await expect(note).toHaveValue('');
    await page.getByRole('button', { name: 'Cerrar el pedido' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Cerrar el pedido' }).click();
    await expect(dialog.getByLabel('Resultado')).toHaveAttribute('aria-invalid', 'true');
    await dialog.getByLabel('Resultado').selectOption('sale');
    await dialog.getByRole('button', { name: 'Cerrar el pedido' }).click();
    await expect(page.getByText('Cerrado: venta')).toBeVisible();
    await page.getByRole('button', { name: 'Reabrir' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Reabrir' }).click();
    await expect(page.getByRole('button', { name: 'Reasignar' })).toBeVisible();

    // The list keeps its filters in the address and exports only what it shows.
    await page.getByRole('link', { name: 'Volver a los pedidos' }).click();
    await expect(page.getByRole('link', { name: other })).toBeVisible();
    await page.getByLabel('Estado').selectOption('in_progress');
    await expect(page.getByRole('link', { name: other })).toHaveCount(0);
    await expect(page).toHaveURL(/estado=in_progress/);
    await page.reload();
    await expect(page.getByLabel('Estado')).toHaveValue('in_progress');
    const waiting = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Exportar en CSV' }).click();
    const file = await waiting;
    const text = await readFile(await file.path(), 'utf8');
    expect(file.suggestedFilename()).toMatch(/^pedidos-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(text).toContain(reference);
    expect(text).not.toContain(other);

    // An address that does not exist explains itself.
    await page.goto(`${PANEL_URL}/pedidos/no-existe/`);
    await expect(page.getByRole('alert')).toContainText('No existe un pedido');
});
