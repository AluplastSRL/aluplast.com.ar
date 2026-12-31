import { expect, type Page, test } from '@playwright/test';
import { ADMIN_SESSION, PANEL_URL } from './support.ts';

test.use({ storageState: ADMIN_SESSION });

const LISTS = [
    '',
    'pedidos/',
    'catalogo/productos/',
    'catalogo/categorias/',
    'catalogo/lineas/',
    'catalogo/colores/',
    'catalogo/atributos/',
    'contenido/obras/',
    'contenido/novedades/',
    'contenido/servicios/',
    'contenido/sucursales/',
    'contenido/empresas/',
    'contenido/preguntas/',
    'contenido/resenas/',
    'sitios/',
    'redirecciones/',
    'usuarios/',
    'auditoria/',
    'correos/',
    'mi-cuenta/'
];
const FORMS = [
    'catalogo/productos/nuevo/',
    'catalogo/categorias/nueva/',
    'catalogo/lineas/nueva/',
    'catalogo/colores/nueva/',
    'catalogo/atributos/nueva/',
    'contenido/obras/nueva/',
    'contenido/novedades/nueva/',
    'contenido/servicios/nueva/',
    'contenido/sucursales/nueva/',
    'contenido/empresas/nueva/',
    'contenido/preguntas/nueva/',
    'contenido/resenas/nueva/',
    'sitios/institutional/hero/',
    'sitios/institutional/contact/',
    'sitios/design/track_record/'
];

/** Controls without a name, as the browser tells them to a screen reader. */
const UNNAMED =
    /^\s*- (button|link|textbox|searchbox|combobox|checkbox|spinbutton|table|dialog)(?! ")/;

/** Problems that somebody with a small phone or a screen reader would have. */
async function findProblems(page: Page): Promise<string[]> {
    const tree = await page.locator('body').ariaSnapshot();
    const unnamed = tree.split('\n').filter((line) => UNNAMED.test(line));
    const measured = await page.evaluate(() => {
        const found: string[] = [];
        const root = document.documentElement;
        const extra = root.scrollWidth - window.innerWidth;
        if (extra > 0) found.push(`scrolls sideways ${extra}px`);
        if (document.querySelectorAll('h1').length !== 1) found.push('needs one h1');
        // An error page also has a title and would pass the other checks.
        if (document.querySelector('[role=alert]') !== null) found.push('shows an error');
        if (document.body.textContent.includes('Página no encontrada'))
            found.push('does not exist');
        if (document.title.trim() === '') found.push('has no title');
        if (!root.lang.startsWith('es')) found.push('is not marked as Spanish');
        const levels = [...document.querySelectorAll('h1, h2, h3, h4')].map(({ tagName }) =>
            Number(tagName[1])
        );
        if (levels.some((level, index) => index > 0 && level > (levels[index - 1] ?? 0) + 1)) {
            found.push(`skips a heading level: ${levels.join()}`);
        }
        const ids = [...document.querySelectorAll('[id]')].map(({ id }) => id);
        if (new Set(ids).size !== ids.length) found.push('repeats an id');
        for (const control of document.querySelectorAll('button, input, select, textarea')) {
            // A checkbox is also used by its label.
            if (control.matches('[type=checkbox], [type=radio]')) continue;
            const { width, height } = control.getBoundingClientRect();
            if (width > 1 && (width < 24 || height < 24)) {
                found.push(`small control: ${control.outerHTML.slice(0, 80)}`);
            }
        }
        // Contrast of every visible text against the first solid background behind it.
        const canvas = document.createElement('canvas').getContext('2d', {
            willReadFrequently: true
        });
        const read = (color: string): number[] => {
            if (canvas === null) return [];
            canvas.clearRect(0, 0, 1, 1);
            canvas.fillStyle = color;
            canvas.fillRect(0, 0, 1, 1);
            return [...canvas.getImageData(0, 0, 1, 1).data];
        };
        const light = (color: number[]): number => {
            const [red = 0, green = 0, blue = 0] = color.slice(0, 3).map((part) => {
                const value = part / 255;
                return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
        };
        for (const element of document.querySelectorAll<HTMLElement>('body *')) {
            const hasText = [...element.childNodes].some(
                (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim() !== ''
            );
            // What is disabled needs no contrast.
            if (!hasText || !element.checkVisibility() || element.closest(':disabled')) continue;
            if (element.getBoundingClientRect().width <= 1) continue;
            let behind: HTMLElement | null = element;
            while (behind !== null && read(getComputedStyle(behind).backgroundColor)[3] !== 255) {
                behind = behind.parentElement;
            }
            const back =
                behind === null ? [255, 255, 255] : read(getComputedStyle(behind).backgroundColor);
            const pair = [light(read(getComputedStyle(element).color)), light(back)];
            const ratio = (Math.max(...pair) + 0.05) / (Math.min(...pair) + 0.05);
            if (ratio < 4.5) {
                found.push(`contrast ${ratio.toFixed(2)}: ${element.textContent?.slice(0, 40)}`);
            }
        }
        return found;
    });
    return [...unnamed.map((line) => `no name: ${line.trim()}`), ...measured];
}

for (const [name, paths] of Object.entries({ lists: LISTS, forms: FORMS })) {
    test(`the ${name} work in a small phone and with a screen reader`, async ({ page }) => {
        test.setTimeout(60_000);
        await page.setViewportSize({ width: 320, height: 640 });
        const problems: Record<string, string[]> = {};
        for (const path of paths) {
            await page.goto(`${PANEL_URL}/${path}`);
            await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
            await expect(page.getByText('Cargando…')).toHaveCount(0);
            const found = await findProblems(page);
            if (found.length > 0) problems[path] = found;
        }
        expect(problems).toEqual({});
    });
}

test('the panel is used with the keyboard alone', async ({ page }) => {
    await page.goto(`${PANEL_URL}/redirecciones/`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Redirecciones');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Ir al contenido' })).toBeFocused();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    const opener = page.getByRole('button', { name: 'Nueva redirección' });
    await expect(opener).toBeFocused();
    const outline = await opener.evaluate((element) => getComputedStyle(element).outlineStyle);
    expect(outline).not.toBe('none');

    // The focus stays inside the window and goes back to what opened it.
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    for (let step = 0; step < 12; step += 1) {
        await page.keyboard.press('Tab');
        await expect(dialog.locator(':focus')).toHaveCount(1);
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
});
