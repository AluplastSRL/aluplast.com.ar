import { test as base, expect } from '@playwright/test';
import { ADMIN, fillSignIn, PANEL_URL, test } from './support.ts';

const PASSWORD = 'Una frase larga 1!';
const NEW_PASSWORD = 'Otra frase larga 2!';

test('an invited user chooses a password, signs in and loses the access', async ({
    page,
    browser
}) => {
    // A private address asks for the session and comes back to the same place.
    await page.goto(`${PANEL_URL}/usuarios/?role=admin`);
    await fillSignIn({ page, email: ADMIN.email, password: 'not the password' });
    await expect(page.getByRole('alert')).toHaveText('El correo o la contraseña no son correctos.');
    await fillSignIn({ page, ...ADMIN });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Usuarios');
    await expect(page).toHaveURL(`${PANEL_URL}/usuarios/?role=admin`);
    await expect(page.getByLabel('Rol')).toHaveValue('admin');

    // The administrator invites somebody and gets the link once.
    await page.getByRole('button', { name: 'Invitar a un usuario' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Crear la invitación' }).click();
    await expect(dialog.getByLabel('Nombre')).toHaveAccessibleDescription('Complete este campo.');
    await dialog.getByLabel('Nombre').fill('Vendedora de prueba');
    await dialog.getByLabel('Correo').fill('ventas@example.com');
    await dialog.getByRole('button', { name: 'Crear la invitación' }).click();
    const link = await dialog.getByLabel('Enlace').inputValue();
    await dialog.getByRole('button', { name: 'Listo' }).click();
    await expect(page.getByRole('button', { name: 'Invitar a un usuario' })).toBeFocused();

    // The guest uses another browser session.
    const guestContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const guest = await guestContext.newPage();
    await guest.goto(link);
    const strength = guest.getByRole('meter', { name: 'Nivel de seguridad' });
    await guest.getByLabel('Contraseña nueva', { exact: true }).fill('solo minusculas');
    await expect(strength).toHaveAttribute('aria-valuetext', 'Débil');
    await guest.getByLabel('Repetir la contraseña', { exact: true }).fill('solo minusculas');
    await guest.getByRole('button', { name: 'Guardar la contraseña' }).click();
    await expect(guest.getByText('falta algún tipo de carácter')).toBeVisible();
    await guest.getByLabel('Contraseña nueva', { exact: true }).fill(PASSWORD);
    await guest.getByLabel('Repetir la contraseña', { exact: true }).fill('otra cosa distinta');
    await guest.getByRole('button', { name: 'Guardar la contraseña' }).click();
    await expect(guest.getByText('Las contraseñas no coinciden.')).toBeVisible();
    await guest.getByLabel('Repetir la contraseña', { exact: true }).fill(PASSWORD);
    await guest.getByRole('button', { name: 'Guardar la contraseña' }).click();
    await guest.getByRole('link', { name: 'Ir al ingreso' }).click();
    await fillSignIn({ page: guest, email: 'ventas@example.com', password: PASSWORD });
    await expect(guest.getByRole('heading', { level: 1 })).toHaveText('Hola, Vendedora de prueba');

    // The menu follows the permissions, and so does the address typed by hand.
    await guest.getByRole('button', { name: 'Abrir el menú' }).click();
    await expect(guest.getByRole('link', { name: 'Inicio' })).toBeVisible();
    await expect(guest.getByRole('link', { name: 'Usuarios' })).toHaveCount(0);
    await guest.goto(`${PANEL_URL}/usuarios/`);
    await expect(guest.getByRole('alert')).toContainText('No tiene permiso para hacer esto.');

    // The new role works at once, and leaving it closes the section.
    const actions = page.getByRole('button', { name: 'Acciones de Vendedora de prueba' });
    await page.getByLabel('Rol').selectOption('');
    await actions.click();
    await page.getByRole('menuitem', { name: 'Cambiar el rol' }).click();
    await page.getByRole('dialog').getByLabel('Rol').selectOption('admin');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(actions).toBeFocused();
    await guest.reload();
    await guest.getByRole('button', { name: 'Acciones de Vendedora de prueba' }).click();
    await guest.getByRole('menuitem', { name: 'Cambiar el rol' }).click();
    await guest.getByRole('dialog').getByLabel('Rol').selectOption('comercial');
    await guest.getByRole('button', { name: 'Guardar' }).click();
    await expect(guest.getByRole('alert')).toContainText('No tiene permiso para hacer esto.');

    // Own password.
    await guest.goto(`${PANEL_URL}/mi-cuenta/`);
    const changeOwn = async (current: string, next: string): Promise<void> => {
        await guest.getByLabel('Contraseña actual', { exact: true }).fill(current);
        await guest.getByLabel('Contraseña nueva', { exact: true }).fill(next);
        await guest.getByLabel('Repetir la contraseña nueva', { exact: true }).fill(next);
        await guest.getByRole('button', { name: 'Cambiar la contraseña' }).click();
    };
    await changeOwn('no es la contraseña', NEW_PASSWORD);
    await expect(guest.getByRole('alert')).toHaveText('La contraseña actual no es correcta.');
    await changeOwn(PASSWORD, NEW_PASSWORD);
    await expect(guest.getByText('Se cerraron sus otras sesiones.').first()).toBeVisible();

    // A forgotten password: the used link fails and the new one works in the same tab.
    await actions.click();
    await page.getByRole('menuitem', { name: 'Generar enlace de contraseña' }).click();
    await page.getByRole('button', { name: 'Generar el enlace' }).click();
    const recovery = await page.getByRole('dialog').getByLabel('Enlace').inputValue();
    await page.getByRole('button', { name: 'Listo' }).click();
    const tab = await guestContext.newPage();
    const choose = async (address: string): Promise<void> => {
        await tab.goto(address);
        await tab.getByLabel('Contraseña nueva', { exact: true }).fill(PASSWORD);
        await tab.getByLabel('Repetir la contraseña', { exact: true }).fill(PASSWORD);
        await tab.getByRole('button', { name: 'Guardar la contraseña' }).click();
    };
    await choose(link);
    await expect(tab.getByRole('alert')).toContainText('El enlace venció o ya se usó.');
    await choose(recovery);
    await expect(tab.getByRole('heading', { level: 1 })).toHaveText('La contraseña quedó guardada');

    // That closed the session of the other tab, which finds out with its next request.
    await changeOwn(PASSWORD, NEW_PASSWORD);
    await expect(guest.getByRole('heading', { level: 1 })).toHaveText(
        'Ingresar a la administración'
    );
    await expect(guest).toHaveURL(/volver=.*mi-cuenta/);
    await guestContext.close();

    // The search finds the user, who can be disabled.
    await page.getByLabel('Buscar por nombre o correo').fill('vendedora');
    await expect(page).toHaveURL(/q=vendedora/);
    await expect(page.getByText('1 resultado')).toBeVisible();
    await actions.click();
    await page.getByRole('menuitem', { name: 'Desactivar' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Desactivar' }).click();
    await expect(page.getByRole('cell', { name: 'Desactivado' })).toBeVisible();

    // The only administrator cannot leave the panel without one.
    await page.getByLabel('Buscar por nombre o correo').fill('');
    await page.getByRole('button', { name: `Acciones de Administración de prueba` }).click();
    await page.getByRole('menuitem', { name: 'Desactivar' }).click();
    const warning = page.getByRole('alertdialog');
    await warning.getByRole('button', { name: 'Desactivar' }).click();
    await expect(warning.getByRole('alert')).toHaveText(
        'Tiene que quedar al menos un administrador activo.'
    );
    await warning.getByRole('button', { name: 'Cancelar' }).click();

    await page.getByRole('button', { name: 'Salir' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Ingresar a la administración'
    );
    await page.goBack();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Ingresar a la administración'
    );
});

test('a link without token is explained and pages cannot be framed', async ({ page }) => {
    const response = await page.goto(`${PANEL_URL}/definir-contrasena/`);

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('El enlace no es válido');
    expect(response?.headers()['x-frame-options']).toBe('DENY');
});

// Without the check of `support.ts`: here something is blocked on purpose.
base('the panel does not run code that is not its own', async ({ page }) => {
    const first = await page.goto(`${PANEL_URL}/ingresar/`);
    const second = await page.request.get(`${PANEL_URL}/ingresar/`);
    const blocked = page.waitForEvent('console', (message) =>
        message.text().includes('Content Security Policy')
    );

    // As a text with a script would do if it reached the page.
    await page.evaluate(() => {
        const script = document.createElement('script');
        script.textContent = 'document.title = "changed"';
        document.body.append(script);
        document.body.insertAdjacentHTML('beforeend', '<img src="x:" onerror="document.title=1">');
    });
    await blocked;

    await expect(page).not.toHaveTitle(/changed|1/);
    const policies = [first?.headers(), second.headers()].map(
        (headers) => headers?.['content-security-policy']
    );
    expect(policies[0]).toContain("script-src 'self' 'nonce-");
    expect(policies[0]).not.toBe(policies[1]);
});
