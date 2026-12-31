import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { type APIRequestContext, expect } from '@playwright/test';
import { fillSignIn, PANEL_URL, SELLER, test } from './support.ts';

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
    await fillSignIn({ page, ...SELLER });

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
    await expect(page.locator('#contenido')).toBeFocused();
    await late.getByRole('button', { name: 'Tomar el pedido' }).click();
    await expect(late.getByText('Otra persona cambió este pedido.').first()).toBeVisible();
    await expect(late.getByRole('button', { name: 'Cerrar el pedido' })).toBeVisible();
    await late.close();

    // Follow-up.
    await page.getByRole('button', { name: 'Agregar la nota' }).click();
    const note = page.getByLabel('Agregar una nota');
    await expect(note).toHaveAccessibleDescription(/Complete este campo/);
    await note.fill('Llamar el lunes');
    await page.getByRole('link', { name: 'Volver a los pedidos' }).click();
    const leaving = page.getByRole('alertdialog');
    await expect(leaving).toContainText('¿Salir sin guardar?');
    await leaving.getByRole('button', { name: 'Cancelar' }).click();
    await expect(note).toHaveValue('Llamar el lunes');
    await page.getByRole('button', { name: 'Agregar la nota' }).click();
    await expect(page.getByRole('listitem').filter({ hasText: 'Llamar el lunes' })).toBeVisible();
    await expect(note).toHaveValue('');
    await page.getByRole('button', { name: 'Cerrar el pedido' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Cerrar el pedido' }).click();
    await expect(dialog.getByLabel('Resultado')).toHaveAttribute('aria-invalid', 'true');
    await dialog.getByLabel('Resultado').selectOption('sale');
    const stale = await page.context().newPage();
    await stale.goto(page.url());
    await stale.getByRole('button', { name: 'Cerrar el pedido' }).click();
    await stale.getByRole('dialog').getByLabel('Resultado').selectOption('discarded');
    await dialog.getByRole('button', { name: 'Cerrar el pedido' }).click();
    await expect(page.getByText('Cerrado: venta')).toBeVisible();

    // The window that was open in another tab closes, tells it and shows the real result.
    await stale.getByRole('dialog').getByRole('button', { name: 'Cerrar el pedido' }).click();
    await expect(stale.getByText('Otra persona cambió este pedido.').first()).toBeVisible();
    await expect(stale.getByRole('dialog')).toHaveCount(0);
    await expect(stale.getByText('Cerrado: venta')).toBeVisible();
    await stale.close();
    await page.getByRole('button', { name: 'Reabrir' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Reabrir' }).click();
    const reassign = page.getByRole('button', { name: 'Reasignar' });
    await expect(reassign).toBeVisible();

    // Whoever gives the order to another person can only read it and add notes.
    await reassign.click();
    await dialog.getByRole('button', { name: 'Asignar' }).click();
    await expect(dialog.getByLabel('Vendedor')).toHaveAttribute('aria-invalid', 'true');
    await dialog.getByLabel('Vendedor').selectOption({ label: 'Administración de prueba' });
    await dialog.getByRole('button', { name: 'Asignar' }).click();
    await expect(page.getByText('asignó el pedido a Administración de prueba')).toBeVisible();
    await expect(reassign).toHaveCount(0);

    // The list keeps its filters in the address and exports only what it shows.
    await page.getByRole('link', { name: 'Volver a los pedidos' }).click();
    await expect(page.getByRole('link', { name: other })).toBeVisible();
    await page.getByLabel('Estado').selectOption('in_progress');
    await expect(page.getByRole('link', { name: other })).toHaveCount(0);
    await expect(page).toHaveURL(/estado=in_progress/);
    await page.reload();
    await expect(page.getByLabel('Estado')).toHaveValue('in_progress');
    const save = async (format: 'CSV' | 'PDF'): Promise<string> => {
        const waiting = page.waitForEvent('download');
        await page.getByRole('button', { name: `Exportar en ${format}` }).click();
        const file = await waiting;
        const name = new RegExp(`^pedidos-\\d{4}-\\d{2}-\\d{2}\\.${format.toLowerCase()}$`);
        expect(file.suggestedFilename()).toMatch(name);
        return readFile(await file.path(), 'utf8');
    };
    const csv = await save('CSV');
    expect(csv).toContain(reference);
    expect(csv).not.toContain(other);
    expect(await save('PDF')).toMatch(/^%PDF-/);

    // A date is typed digit by digit, and the last day is included.
    await page.getByLabel('Estado').selectOption('');
    const today = new Date().toLocaleDateString('en-CA', {
        timeZone: 'America/Argentina/Buenos_Aires'
    });
    const [year = '', month = '', day = ''] = today.split('-');
    await page.getByLabel('Hasta').focus();
    await page.getByLabel('Hasta').pressSequentially(`${month}${day}${year}`, { delay: 60 });
    await expect(page.getByLabel('Hasta')).toHaveValue(today);
    await expect(page.getByRole('link', { name: other })).toBeVisible();

    // A seller without access anymore is still visible as a filter that can be removed.
    await page.goto(`${PANEL_URL}/pedidos/?vendedor=${randomUUID()}`);
    const seller = page.getByLabel('Vendedor');
    await expect(seller.locator('option:checked')).toHaveText('Persona sin acceso');
    await seller.selectOption('');
    await expect(page.getByRole('link', { name: other })).toBeVisible();

    // An address that does not exist explains itself.
    await page.goto(`${PANEL_URL}/pedidos/no-existe/`);
    await expect(page.getByRole('alert')).toContainText('No existe un pedido');
});
