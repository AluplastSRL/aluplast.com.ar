import { expect } from '@playwright/test';
import { API_URL, PANEL_URL, SELLER_SESSION, test } from './support.ts';

const WEB_URL = 'http://127.0.0.1:4321';

test.use({ storageState: SELLER_SESSION });

test('a visitor writes from the contact page and a seller answers once', async ({ page }) => {
    await page.goto(`${WEB_URL}/contacto/`);
    await page.getByLabel('Nombre y apellido').fill('Consulta de prueba');
    await page.getByLabel('Correo electrónico').fill('consulta@example.com');
    const send = page.getByRole('button', { name: 'Enviar la consulta' });
    await send.click();
    await expect(page.getByLabel('Mensaje')).toBeFocused();
    await page.getByLabel('Mensaje').fill('¿Hacen aberturas a medida?');

    // The message arrives but its answer is lost: trying again does not duplicate it.
    await page.route(`${API_URL}/inquiries`, async (route) => {
        await route.fetch();
        await route.abort();
    });
    await send.click();
    await expect(page.getByRole('alert')).toContainText('No pudimos enviar su consulta');
    await expect(page.getByLabel('Mensaje')).toHaveValue('¿Hacen aberturas a medida?');
    await page.unroute(`${API_URL}/inquiries`);
    await send.click();
    await expect(page.getByRole('heading', { name: 'Recibimos su consulta' })).toBeFocused();
    await expect(send).toBeHidden();
    await page.getByRole('button', { name: 'Enviar otra consulta' }).click();
    await expect(page.getByLabel('Nombre y apellido')).toBeFocused();
    await expect(page.getByLabel('Mensaje')).toHaveValue('');
    expect(page.url()).toBe(`${WEB_URL}/contacto/`);

    await page.goto(PANEL_URL);
    await page.getByRole('link', { name: /Consultas nuevas/ }).click();
    await expect(page.getByLabel('Estado')).toHaveValue('new');
    const people = page.getByRole('link', { name: 'Consulta de prueba' });
    await expect(people).toHaveCount(1);
    await people.click();
    await expect(page.getByText('¿Hacen aberturas a medida?')).toBeVisible();
    await page.getByRole('button', { name: 'Marcar como respondida' }).click();
    await expect(page.getByText('La consulta quedó como respondida.').first()).toBeVisible();
    await expect(page.getByRole('main').getByText('Comercial de prueba')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Volver a marcar como nueva' })).toBeVisible();
});
