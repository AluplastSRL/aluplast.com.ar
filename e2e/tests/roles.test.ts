import { expect, type Page } from '@playwright/test';
import { ADMIN_SESSION, EDITOR_SESSION, PANEL_URL, SELLER_SESSION, test } from './support.ts';

const title = (page: Page) => page.getByRole('heading', { level: 1 });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const menuOf = (page: Page) =>
    page.getByRole('navigation', { name: 'Secciones' }).getByRole('link').allInnerTexts();

const CATALOG = ['Productos', 'Categorías', 'Líneas', 'Colores y telas', 'Atributos'];
const CONTENT = [
    'Obras',
    'Novedades',
    'Servicios',
    'Sucursales',
    'Empresas',
    'Preguntas frecuentes',
    'Reseñas',
    'Textos de los sitios',
    'Redirecciones'
];

/** Opens addresses typed by hand and checks that each one is closed. */
async function expectClosed(page: Page, paths: readonly string[]) {
    for (const path of paths) {
        await page.goto(`${PANEL_URL}/${path}/`);
        await expect(page.getByRole('alert'), path).toContainText(
            'No tiene permiso para hacer esto.'
        );
    }
}

test.describe('the content editor', () => {
    test.use({ storageState: EDITOR_SESSION });

    test('publishes content and leaves its trace', async ({ page, browser }) => {
        await page.goto(PANEL_URL);
        await expect(title(page)).toHaveText('Hola, Contenidos de prueba');
        expect(await menuOf(page)).toEqual(['Inicio', ...CATALOG, ...CONTENT]);
        await expect(page.getByText('Pedidos nuevos')).toHaveCount(0);

        await page.goto(`${PANEL_URL}/contenido/preguntas/nueva/`);
        await page.getByLabel('Pregunta', { exact: true }).fill('¿Quién la cargó?');
        await page.getByRole('textbox', { name: 'Respuesta' }).click();
        await page.keyboard.type('Primera respuesta');
        await button(page, 'Guardar').click();
        await expect(title(page)).toHaveText('¿Quién la cargó?');
        await button(page, 'Publicar').click();
        await expect(page.getByText('Publicado', { exact: true })).toBeVisible();
        await page.getByLabel('Tema').fill('Envíos');
        await button(page, 'Guardar y publicar cambios').click();
        await expect(page.getByText(/Se guardó la pregunta/).first()).toBeVisible();
        await button(page, 'Eliminar').click();
        await page.getByRole('alertdialog').getByRole('button', { name: 'Eliminar' }).click();
        await page.goto(`${PANEL_URL}/contenido/preguntas/?estado=trash`);

        // Only an administrator takes something out of the trash.
        await page.getByRole('link', { name: '¿Quién la cargó?' }).click();
        await expect(title(page)).toHaveText('¿Quién la cargó?');
        await expect(page.getByLabel('Pregunta', { exact: true })).toBeDisabled();
        await expect(button(page, 'Restaurar')).toHaveCount(0);

        await page.goto(`${PANEL_URL}/redirecciones/`);
        await expect(title(page)).toHaveText('Redirecciones');
        await expect(button(page, 'Nueva redirección')).toHaveCount(0);
        await expectClosed(page, ['pedidos', 'consultas', 'usuarios', 'auditoria', 'correos']);

        // The administrator sees who did it and what changed.
        const context = await browser.newContext({ storageState: ADMIN_SESSION });
        const admin = await context.newPage();
        await admin.goto(`${PANEL_URL}/auditoria/`);
        await admin
            .getByLabel('Quién', { exact: true })
            .selectOption({ label: 'Contenidos de prueba' });
        await admin
            .getByLabel('Qué', { exact: true })
            .selectOption({ label: 'Pregunta frecuente' });
        await admin.getByLabel('Acción', { exact: true }).selectOption({ label: 'Cambio' });
        const subject = 'Pregunta frecuente: ¿Quién la cargó? (Aluplast Aberturas)';
        await button(admin, `Ver el detalle: Cambio, ${subject}`).click();
        const dialog = admin.getByRole('dialog', { name: subject });
        await expect(dialog).toContainText('Contenidos de prueba');
        await expect(dialog.getByRole('listitem')).toHaveText([/Tema.*Vacío.*Envíos/s]);
        await dialog.getByRole('button', { name: 'Ver todo su historial' }).click();
        await expect(admin.getByText('4 resultados', { exact: true })).toBeVisible();
        await button(admin, `Ver el detalle: Creación, ${subject}`).click();
        await dialog.getByRole('link', { name: 'Abrir' }).click();
        await expect(title(admin)).toHaveText('¿Quién la cargó?');
        await expect(button(admin, 'Restaurar')).toBeVisible();
        await context.close();
    });
});

test.describe('the seller', () => {
    test.use({ storageState: SELLER_SESSION });

    test('works with orders and only looks at the catalog', async ({ page }) => {
        await page.goto(PANEL_URL);
        await expect(title(page)).toHaveText('Hola, Comercial de prueba');
        expect(await menuOf(page)).toEqual(['Inicio', 'Pedidos', 'Consultas', ...CATALOG]);
        await expect(page.getByText('Contenido sin publicar')).toHaveCount(0);

        await page.goto(`${PANEL_URL}/catalogo/productos/`);
        await expect(title(page)).toHaveText('Productos');
        await expect(button(page, 'Nuevo producto')).toHaveCount(0);
        await page.getByRole('table').getByRole('link').first().click();
        await expect(page.getByLabel('Nombre', { exact: true })).toBeDisabled();
        await expect(page.getByRole('button', { name: /^Guardar/ })).toHaveCount(0);

        await expectClosed(page, [
            'catalogo/productos/nuevo',
            'contenido/obras',
            'sitios',
            'redirecciones',
            'usuarios',
            'auditoria',
            'correos'
        ]);
    });
});

test.describe('the administrator', () => {
    test.use({ storageState: ADMIN_SESSION });

    test('sees every section and sends a failed email again', async ({ page }) => {
        await page.goto(PANEL_URL);
        await expect(title(page)).toHaveText('Hola, Administración de prueba');
        expect(await menuOf(page)).toEqual([
            'Inicio',
            'Pedidos',
            'Consultas',
            ...CATALOG,
            ...CONTENT,
            'Usuarios',
            'Auditoría',
            'Correos'
        ]);
        await page.getByRole('link', { name: 'Ver correos fallidos' }).click();
        await expect(title(page)).toHaveText('Correos');
        await expect(page.getByLabel('Estado')).toHaveValue('failed');
        await button(page, 'Reintentar el correo a cliente-fallido@example.com').click();
        await expect(page.getByText('No hay correos que coincidan con los filtros.')).toBeVisible();
        await page.getByLabel('Estado').selectOption('');
        const row = page.getByRole('row').filter({ hasText: 'cliente-fallido@example.com' });
        await expect(row).toContainText('Copia al cliente');
        await expect(row).toContainText(/Pendiente|Enviado/);

        await page.goto(`${PANEL_URL}/auditoria/?tipo=email`);
        await expect(page.getByText('Correo: Copia al cliente', { exact: true })).toBeVisible();
    });
});
