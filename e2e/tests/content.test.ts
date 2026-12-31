import { type APIRequestContext, expect, type Page } from '@playwright/test';
import { ADMIN_SESSION, API_URL, PANEL_URL, PICTURE, test } from './support.ts';

test.use({ storageState: ADMIN_SESSION });

const title = (page: Page) => page.getByRole('heading', { level: 1 });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const field = (page: Page, name: string) => page.getByLabel(name, { exact: true });
// The editor of long texts has a button with the same name.
const titleField = (page: Page) => page.getByRole('textbox', { name: 'Título', exact: true });
const YOUTUBE = 'https://youtu.be/aqz-KE-bpKQ';

/** Opens a section from the menu and starts something new. */
async function startNew(page: Page, { section, create }: { section: string; create: string }) {
    await page
        .getByRole('navigation', { name: 'Secciones' })
        .getByRole('link', { name: section, exact: true })
        .click();
    await expect(title(page)).toHaveText(section);
    await button(page, create).click();
    await expect(title(page)).toHaveText(create);
}

/** Saves what is open, waits for its page and publishes it. */
async function saveAndPublish(page: Page, name: string) {
    await button(page, 'Guardar').first().click();
    await expect(title(page)).toHaveText(name);
    await button(page, 'Publicar').click();
    await expect(page.getByText('Publicado', { exact: true })).toBeVisible();
}

async function uploadPicture(page: Page, opener: string) {
    await button(page, opener).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel(/^Archivo/).setInputFiles(PICTURE);
    await dialog.getByLabel('Descripción').fill('Foto de prueba');
    await dialog.getByRole('button', { name: 'Subir', exact: true }).click();
    await expect(dialog).toHaveCount(0);
}

const read = async (request: APIRequestContext, path: string) =>
    (await request.get(`${API_URL}/${path}`)).json();

test('a project with its gallery changes its address and leaves a redirect', async ({
    page,
    request
}) => {
    await page.goto(PANEL_URL);
    await startNew(page, { section: 'Obras', create: 'Nueva obra' });
    await field(page, 'Nombre').fill('Edificio de prueba');
    await field(page, 'Año').fill('2.024');
    await field(page, 'Lugar').fill('Colón');
    await expect(field(page, 'Dirección')).toHaveValue('edificio-de-prueba');
    await button(page, 'Guardar').click();
    await expect(title(page)).toHaveText('Edificio de prueba');

    // The files are saved apart, in the chosen order, and stop the other actions.
    await uploadPicture(page, 'Subir fotos o videos');
    await button(page, 'Agregar de YouTube').click();
    const video = page.getByRole('dialog');
    await video.getByLabel('Dirección del video').fill(YOUTUBE);
    await video.getByLabel('Título').fill('Recorrido');
    await video.getByRole('button', { name: 'Agregar', exact: true }).click();
    await expect(button(page, 'Publicar')).toBeDisabled();
    await button(page, 'Subir Recorrido').click();
    await page.getByRole('link', { name: 'Volver a obras' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar' }).click();
    const gallery = page.getByRole('region', { name: 'Fotos y videos' });
    await gallery.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(page.getByText('Se guardaron las fotos y los videos.').first()).toBeVisible();
    await button(page, 'Publicar').click();
    await expect(page.getByText('Publicado', { exact: true })).toBeVisible();

    const project = await read(request, 'sites/institutional/projects/edificio-de-prueba');
    expect(project).toMatchObject({ year: 2024, location: 'Colón' });
    expect(project.media.map(({ kind }: { kind: string }) => kind)).toEqual(['video', 'image']);

    // Saving the data keeps the gallery. The old address redirects.
    // The notice of the first save has to go away: it says the same as the next one.
    await expect(page.getByText(/Se guardó la obra/)).toHaveCount(0, { timeout: 10_000 });
    await field(page, 'Dirección').fill('edificio-nuevo');
    await button(page, 'Guardar y publicar cambios').first().click();
    await expect(page.getByText(/Se guardó la obra/).first()).toBeVisible();
    await expect(gallery.getByRole('listitem')).toHaveCount(2);
    await page.getByRole('link', { name: 'Redirecciones' }).click();
    const rows = page.getByRole('table', { name: 'Redirecciones' }).getByRole('row');
    const automatic = rows.filter({ hasText: '/proyectos/edificio-de-prueba/' });
    await expect(automatic).toContainText('/proyectos/edificio-nuevo/');
    await expect(automatic).toContainText('Automática');
});

test('redirects are checked before they hide a page', async ({ page, request }) => {
    await page.goto(`${PANEL_URL}/redirecciones/`);
    await button(page, 'Nueva redirección').click();
    const dialog = page.getByRole('dialog');
    const from = dialog.getByLabel('Dirección anterior');
    const to = dialog.getByLabel('Dirección nueva');
    await from.fill('https://ejemplo.com/proyectos/obra-ejemplo');
    await to.fill('/proyectos');
    await dialog.getByRole('button', { name: 'Guardar' }).click();
    await expect(from).toHaveAccessibleDescription(/página publicada/);
    await expect(from).toHaveValue('/proyectos/obra-ejemplo/');
    await from.fill('/obra-vieja.html');
    await page.keyboard.press('Enter');
    await expect(dialog).toHaveCount(0);
    const { items } = await read(request, 'sites/institutional/redirects');
    expect(items).toContainEqual({ fromPath: '/obra-vieja.html', toPath: '/proyectos/' });

    await button(page, 'Acciones de /obra-vieja.html').click();
    await page.getByRole('menuitem', { name: 'Editar' }).click();
    await dialog.getByLabel('Nota').fill('Pedido del cliente');
    await dialog.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Pedido del cliente')).toBeVisible();
    await button(page, 'Acciones de /obra-vieja.html').click();
    await page.getByRole('menuitem', { name: 'Borrar definitivamente' }).click();
    const confirm = page.getByRole('alertdialog');
    await confirm.getByRole('button', { name: 'Borrar definitivamente' }).click();
    await expect(page.getByText('/obra-vieja.html', { exact: true })).toHaveCount(0);
});

test('the other sections are loaded and published', async ({ page, request }) => {
    test.setTimeout(60_000);
    await page.goto(PANEL_URL);

    // News: an article needs its text, and a post needs its link.
    await startNew(page, { section: 'Novedades', create: 'Nueva novedad' });
    await titleField(page).fill('Artículo de prueba');
    // Only a part of the date was written: it is not the same as leaving it empty.
    await field(page, 'Fecha').press('1');
    await button(page, 'Guardar').click();
    await expect(field(page, 'Fecha')).toHaveAccessibleDescription(/Escriba la fecha completa/);
    await field(page, 'Fecha').fill('2026-03-15');
    await button(page, 'Guardar').click();
    await expect(page.getByText('Complete este campo.')).toHaveCount(1);
    await page.getByRole('textbox', { name: 'Contenido' }).click();
    await page.keyboard.type('Texto del artículo');
    await saveAndPublish(page, 'Artículo de prueba');
    await expect(field(page, 'Tipo')).toBeDisabled();
    await startNew(page, { section: 'Novedades', create: 'Nueva novedad' });
    await field(page, 'Tipo').selectOption({ label: 'Publicación de una red' });
    await titleField(page).fill('Publicación de prueba');
    await field(page, 'Enlace a la publicación').fill('https://example.com/p/1');
    await button(page, 'Guardar').click();
    await expect(title(page)).toHaveText('Publicación de prueba');
    await titleField(page).fill('Publicación corregida');
    await saveAndPublish(page, 'Publicación corregida');
    const news = await read(request, 'sites/institutional/news');
    expect(news.items).toMatchObject([
        { kind: 'social_post', title: 'Publicación corregida', socialNetwork: 'instagram' },
        { kind: 'article', slug: 'articulo-de-prueba', publishedAt: '2026-03-15T03:00:00.000Z' }
    ]);

    await startNew(page, { section: 'Servicios', create: 'Nuevo servicio' });
    await field(page, 'Nombre').fill('Servicio de prueba');
    await field(page, 'Sitio').selectOption({ label: 'Design' });
    await uploadPicture(page, 'Subir una imagen');
    await saveAndPublish(page, 'Servicio de prueba');
    const services = await read(request, 'sites/design/services');
    expect(services.items).toMatchObject([
        { slug: 'servicio-de-prueba', cover: { altText: 'Foto de prueba' } }
    ]);

    await startNew(page, { section: 'Sucursales', create: 'Nueva sucursal' });
    await field(page, 'Nombre').fill('Sucursal de prueba');
    await field(page, 'Localidad').fill('Colón');
    await field(page, 'Provincia').fill('Entre Ríos');
    await field(page, 'WhatsApp').fill('sin número');
    await field(page, 'Coordenadas').fill('-32.2167');
    await button(page, 'Guardar').click();
    await expect(field(page, 'WhatsApp')).toHaveAccessibleDescription(/Escriba un teléfono/);
    await expect(field(page, 'Coordenadas')).toHaveAccessibleDescription(/latitud y longitud/);
    await field(page, 'WhatsApp').fill('+54 345 555-0101');
    await field(page, 'Coordenadas').fill('-32.2167, -58.1333');
    await saveAndPublish(page, 'Sucursal de prueba');
    await page.reload();
    await expect(field(page, 'Coordenadas')).toHaveValue('-32.2167, -58.1333');

    // A review names its branch. Without the branch it is still shown.
    await startNew(page, { section: 'Reseñas', create: 'Nueva reseña' });
    await field(page, 'Autor').fill('Cliente de prueba');
    await button(page, 'Guardar').click();
    await expect(field(page, 'Puntaje')).toHaveAccessibleDescription('Elija el puntaje.');
    await expect(field(page, 'Origen')).toHaveAccessibleDescription('Elija el origen.');
    await field(page, 'Origen').selectOption('google');
    await field(page, 'Puntaje').selectOption('4');
    await field(page, 'Sucursal').selectOption({ label: 'Sucursal de prueba' });
    await saveAndPublish(page, 'Cliente de prueba');
    const reviews = await read(request, 'sites/institutional/reviews');
    expect(reviews.items).toMatchObject([{ rating: 4, branchId: expect.any(String) }]);

    await startNew(page, { section: 'Empresas', create: 'Nueva empresa' });
    await button(page, 'Guardar').click();
    await expect(page.getByText('Suba el logo de la empresa.')).toBeVisible();
    await uploadPicture(page, 'Subir una imagen');
    await saveAndPublish(page, 'Empresa sin nombre');
    await expect(field(page, 'Nombre')).toHaveValue('');
    const partners = await read(request, 'sites/design/partners');
    expect(partners.items).toMatchObject([{ name: null }]);

    // A question that stays as a draft is announced in the home page.
    await startNew(page, { section: 'Preguntas frecuentes', create: 'Nueva pregunta' });
    await field(page, 'Pregunta').fill('¿Hacen envíos?');
    await page.getByRole('textbox', { name: 'Respuesta' }).click();
    await page.keyboard.type('Respuesta de prueba');
    await button(page, 'Guardar').click();
    await expect(title(page)).toHaveText('¿Hacen envíos?');
    await page.getByRole('link', { name: 'Inicio', exact: true }).click();
    const drafts = page.getByRole('region', { name: 'Contenido sin publicar' });
    await expect(drafts).toContainText('1 borrador');
    await drafts.getByRole('link', { name: 'Preguntas frecuentes' }).click();
    await expect(page.getByLabel('Estado')).toHaveValue('draft');
    await expect(page.getByRole('link', { name: '¿Hacen envíos?' })).toBeVisible();
});

test('a fixed block keeps what another person saves meanwhile', async ({ page, request }) => {
    const address = `${API_URL}/admin/sites/institutional/contents`;
    const saveElsewhere = async (key: string, data: object) => {
        const answer = await page.request.put(`${address}/${key}`, {
            data: { data },
            headers: { origin: PANEL_URL }
        });
        expect(answer.status()).toBe(200);
    };
    const published = async () => (await read(request, 'sites/institutional/contents')).contents;

    await page.goto(`${PANEL_URL}/sitios/`);
    await page.getByRole('link', { name: 'Portada: Institucional' }).click();
    await expect(titleField(page)).toHaveValue('Portada de ejemplo');
    await field(page, 'Botón principal: destino').fill('contacto');
    await button(page, 'Guardar y publicar cambios').click();
    await expect(field(page, 'Botón principal: texto')).toHaveAccessibleDescription(
        'Complete este campo.'
    );
    await expect(field(page, 'Botón principal: destino')).toHaveAccessibleDescription(
        /una página del sitio/
    );
    await field(page, 'Botón principal: texto').fill('Contacto');
    await field(page, 'Botón principal: destino').fill('/contacto');
    const { hero } = await published();
    await saveElsewhere('hero', { ...hero, subtitle: 'De otra persona' });
    await button(page, 'Guardar y publicar cambios').click();
    await expect(page.getByText(/Ya se ve en el sitio/).first()).toBeVisible();
    await expect(field(page, 'Bajada')).toHaveValue('De otra persona');
    expect((await published()).hero).toMatchObject({
        subtitle: 'De otra persona',
        primaryLink: { label: 'Contacto', href: '/contacto/' }
    });

    // A button that nobody touched here is not sent, and Enter also adds the final slash.
    const link = { label: 'De otra persona', href: '/catalogo/' };
    await saveElsewhere('hero', { ...(await published()).hero, primaryLink: link });
    await field(page, 'Segundo botón: texto').fill('Obras');
    await field(page, 'Segundo botón: destino').fill('/proyectos');
    await field(page, 'Segundo botón: destino').press('Enter');
    await expect(field(page, 'Botón principal: texto')).toHaveValue('De otra persona');
    // The page shows the newer data just before it saves.
    await expect
        .poll(async () => (await published()).hero)
        .toMatchObject({
            primaryLink: link,
            secondaryLink: { label: 'Obras', href: '/proyectos/' }
        });

    // Somebody else fills an empty block first: it is told, and nothing is lost.
    await page.getByRole('link', { name: 'Volver a textos de los sitios' }).click();
    await page.getByRole('link', { name: 'Contacto: Institucional' }).click();
    await field(page, 'Teléfono').fill('+54 345 555-0102');
    await button(page, 'Agregar una red').click();
    await field(page, 'Dirección de la cuenta').fill('https://example.com/cuenta');
    await saveElsewhere('contact', {
        phone: null,
        whatsapp: null,
        email: 'contacto@example.com',
        address: null,
        socialLinks: []
    });
    await button(page, 'Guardar y publicar cambios').click();
    await expect(page.getByRole('alert')).toContainText('Otra persona lo cargó');
    await expect(field(page, 'Correo')).toHaveValue('contacto@example.com');
    await expect(field(page, 'Teléfono')).toHaveValue('+54 345 555-0102');
    await button(page, 'Guardar y publicar cambios').click();
    await expect(page.getByText(/Se guardó «Contacto»/).first()).toBeVisible();
    expect((await published()).contact).toMatchObject({
        phone: '+54 345 555-0102',
        email: 'contacto@example.com',
        socialLinks: [{ network: 'instagram', url: 'https://example.com/cuenta' }]
    });

    // An address that does not exist goes back to the list.
    await page.goto(`${PANEL_URL}/sitios/design/design_banner/`);
    await expect(title(page)).toHaveText('Textos de los sitios');
});
