import { expect } from '@playwright/test';
import { ADMIN_SESSION, API_URL, PANEL_URL, test } from './support.ts';

const WEB_URL = 'http://127.0.0.1:4321';

test.use({ storageState: ADMIN_SESSION });

test('the home shows each block when it has content', async ({ page }) => {
    const save = async (key: string, data: object) => {
        const answer = await page.request.put(
            `${API_URL}/admin/sites/institutional/contents/${key}`,
            { data: { data }, headers: { origin: PANEL_URL } }
        );
        expect(answer.status()).toBe(200);
    };
    await page.goto(WEB_URL);
    await expect(page.getByRole('region', { name: 'Trayectoria' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /Ver el video/ })).toHaveCount(0);
    await expect(page.getByText('¿Es una pregunta de ejemplo?')).toBeVisible();

    const upload = await page.request.post(`${API_URL}/admin/media/youtube`, {
        data: { videoId: 'web-home-01', title: 'Video de prueba' },
        headers: { origin: PANEL_URL }
    });
    expect(upload.ok()).toBe(true);
    const { id } = await upload.json();
    await save('track_record', { title: null, figures: [{ value: 'N.º 1', label: 'Ejemplo' }] });
    await save('factory_video', {
        title: 'Video de prueba',
        text: null,
        videoMediaId: id,
        posterMediaId: null
    });
    const requested: string[] = [];
    await page.route(/youtube/, async (route) => {
        requested.push(route.request().url());
        await route.abort();
    });
    await page.reload();

    await expect(page.getByRole('region', { name: 'Trayectoria' })).toContainText('N.º 1');
    // The player is requested only when somebody asks for it, and goes away when it closes.
    await page.waitForLoadState('networkidle');
    expect(requested).toEqual([]);
    await page.getByRole('link', { name: 'Ver el video: Video de prueba' }).click();
    const dialog = page.getByRole('dialog', { name: 'Video de prueba' });
    await expect(dialog.locator('iframe')).toHaveCount(1);
    await expect.poll(() => requested.length).toBe(1);
    await dialog.getByRole('button', { name: 'Cerrar el video' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('iframe')).toHaveCount(0);
});

test('the menu works on a phone and the page never scrolls sideways', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(WEB_URL);

    const menu = page.getByRole('navigation', { name: 'Menú' });
    await expect(menu).toBeHidden();
    await page.getByRole('button', { name: 'Menú' }).click();
    await expect(menu.getByRole('link', { name: 'Proyectos' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(extra).toBe(0);
});

test('the menu is clear over the cover of the home and dark once the page moves', async ({
    page
}) => {
    const header = page.locator('.site-header');
    await page.goto(`${WEB_URL}/`);
    await expect(header).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');

    await page.mouse.wheel(0, 400);

    await expect(header).toHaveCSS('background-color', 'rgb(18, 19, 21)');
    await page.goto(`${WEB_URL}/contacto/`);
    await expect(header).toHaveCSS('background-color', 'rgb(18, 19, 21)');
});

test('a button goes back to the start of the page, once a part of it has passed', async ({
    page
}) => {
    await page.goto(`${WEB_URL}/`);
    const up = page.getByRole('button', { name: 'Volver arriba' });
    await expect(up).toBeHidden();

    await page.mouse.wheel(0, 3000);
    await up.click();

    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(up).toBeHidden();
    await expect(page.getByRole('main')).toBeFocused();
});

test('addresses end in a slash and an unknown one says so', async ({ page, request }) => {
    const health = await request.get(`${WEB_URL}/health`, { maxRedirects: 0 });
    expect(health.status()).toBe(301);
    expect(health.headers().location).toBe('/health/');
    expect((await request.get(`${WEB_URL}/health/`)).status()).toBe(200);

    const response = await page.goto(`${WEB_URL}/no-existe/`);

    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('No encontramos esta página');
});
