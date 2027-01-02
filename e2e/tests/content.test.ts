import { type APIRequestContext, expect, type Page } from '@playwright/test';
import { ADMIN_SESSION, API_URL, PANEL_URL, PICTURE, send, test } from './support.ts';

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

/** Opens a row of a section from the menu. */
async function openRow(page: Page, { section, name }: { section: string; name: string }) {
    await page
        .getByRole('navigation', { name: 'Secciones' })
        .getByRole('link', { name: section, exact: true })
        .click();
    await expect(title(page)).toHaveText(section);
    await page.getByRole('link', { name, exact: true }).click();
    await expect(title(page)).toHaveText(name);
}

/** Adds something that the panel does not create, as an import would do. */
async function createElsewhere(page: Page, path: string, data: object) {
    const answer = await page.request.post(`${API_URL}/admin/${path}`, {
        data,
        headers: { origin: PANEL_URL }
    });
    expect(answer.status()).toBe(200);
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

    // From the menu of a row: it is copied as a draft, and its history is opened.
    await page.goto(`${PANEL_URL}/contenido/obras/`);
    await button(page, 'Acciones de Edificio de prueba').click();
    await page.getByRole('menuitem', { name: 'Duplicar' }).click();
    await expect(title(page)).toHaveText('Edificio de prueba (copia)');
    await expect(page.getByText('Borrador', { exact: true })).toBeVisible();
    await expect(field(page, 'Dirección')).toHaveValue('edificio-de-prueba-copia');
    await page.getByRole('link', { name: 'Volver a obras' }).click();
    await button(page, 'Acciones de Edificio de prueba').click();
    await page.getByRole('menuitem', { name: 'Destacar en la portada' }).click();
    await expect(page.getByText(/Se destacó la obra/).first()).toBeVisible();
    await button(page, 'Acciones de Edificio de prueba').click();
    await expect(page.getByRole('menuitem', { name: 'Quitar de la portada' })).toBeVisible();
    await page.getByRole('menuitem', { name: 'Ver historial' }).click();
    await expect(title(page)).toHaveText('Auditoría');
    await expect(page).toHaveURL(/elemento=/);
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
    await startNew(page, { section: 'Novedades', create: 'Nuevo artículo' });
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
    // A post of a network is shown and published, but nobody edits it.
    await createElsewhere(page, 'news', {
        kind: 'social_post',
        site: 'institutional',
        title: 'Publicación de prueba',
        slug: 'publicacion-de-prueba',
        summary: 'Texto de la red',
        socialNetwork: 'instagram',
        externalUrl: 'https://example.com/p/1'
    });
    await openRow(page, { section: 'Novedades', name: 'Publicación de prueba' });
    await expect(page.getByText('Texto de la red')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ver la publicación original' })).toHaveAttribute(
        'href',
        'https://example.com/p/1'
    );
    await expect(page.locator('main').getByRole('textbox')).toHaveCount(0);
    // Its photos can be changed, and nothing is published until they are saved.
    await uploadPicture(page, 'Subir fotos o videos');
    await expect(button(page, 'Publicar')).toBeDisabled();
    await page
        .getByRole('region', { name: 'Fotos y videos' })
        .getByRole('button', { name: /^Guardar/ })
        .click();
    await expect(page.getByText('Se guardaron las fotos y los videos.').first()).toBeVisible();
    await button(page, 'Publicar').click();
    await expect(page.getByText('Publicado', { exact: true })).toBeVisible();
    const news = await read(request, 'sites/institutional/news');
    // Other tests publish news at the same time.
    const own = news.items.filter(({ title }: { title: string }) => title.endsWith('de prueba'));
    expect(own).toMatchObject([
        { kind: 'social_post', title: 'Publicación de prueba', media: [{ kind: 'image' }] },
        { kind: 'article', slug: 'articulo-de-prueba', publishedAt: '2026-03-15T03:00:00.000Z' }
    ]);

    await startNew(page, { section: 'Servicios', create: 'Nuevo servicio' });
    await field(page, 'Nombre').fill('Servicio de prueba');
    await field(page, 'Sitio').selectOption({ label: 'Aluplast Design' });
    // What the search engines are going to show, without writing it.
    await expect(field(page, 'Título para buscadores')).toHaveAttribute(
        'placeholder',
        'Servicio de prueba'
    );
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

    // The reviews come from Google: they are not created nor edited.
    await createElsewhere(page, 'reviews', {
        source: 'google',
        authorName: 'Cliente de prueba',
        rating: 4,
        branchId: page.url().split('/').at(-2)
    });
    await openRow(page, { section: 'Reseñas', name: 'Cliente de prueba' });
    await expect(page.getByText('4 de 5')).toBeVisible();
    await expect(page.locator('main')).toContainText('Sucursal de prueba');
    await expect(page.locator('main').getByRole('textbox')).toHaveCount(0);
    await button(page, 'Publicar').click();
    await expect(page.getByText('Publicado', { exact: true })).toBeVisible();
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
    // In the site, a few logos stay still and have nothing to pause.
    const home = await page.context().newPage();
    await home.goto('http://127.0.0.1:4321/');
    await expect(home.getByRole('region', { name: 'Empresas que confían' })).toBeVisible();
    await expect(home.locator('partner-carousel')).not.toHaveAttribute('data-moving');
    await expect(home.getByRole('button', { name: 'Pausar el movimiento' })).toHaveCount(0);
    // With many, they move and can be stopped.
    const [{ logo }] = partners.items;
    for (let count = 0; count < 15; count += 1) {
        const data = {
            name: `Empresa ${count}`,
            logoMediaId: logo.id,
            websiteUrl: `https://example.com/${count}`
        };
        const { id } = await send({ request, path: 'partners', data });
        await send({ request, path: `partners/${id}/publish` });
    }
    await home.reload();
    const logos = home.locator('partner-carousel');
    const centre = logos.locator('[data-place="active"]');
    await centre.scrollIntoViewIfNeeded();
    await expect(centre.getByRole('link', { name: 'Empresa 0', exact: true })).toBeVisible();
    await expect(logos.getByRole('link', { name: 'Empresa 1', exact: true })).toHaveAttribute(
        'href',
        'https://example.com/1'
    );
    await logos.getByRole('button', { name: 'Pausar el movimiento' }).click();
    await expect(logos.getByRole('button', { name: 'Reanudar el movimiento' })).toBeVisible();
    const stopped = await centre.getByRole('link').getAttribute('aria-label');
    await home.waitForTimeout(3500);
    expect(await centre.getByRole('link').getAttribute('aria-label')).toBe(stopped);
    // With the keyboard, each one comes to the centre: most of them are out of the screen.
    await logos.getByRole('button').focus();
    for (let count = 0; count < 9; count += 1) await home.keyboard.press('Tab');
    await expect(centre.getByRole('link')).toBeFocused();
    await expect(centre).toBeInViewport({ ratio: 1 });
    await home.close();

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
    await page.getByRole('link', { name: 'Portada: Aluplast Aberturas' }).click();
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
    await page.getByRole('link', { name: 'Contacto: Aluplast Aberturas' }).click();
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
