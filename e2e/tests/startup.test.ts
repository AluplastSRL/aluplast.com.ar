import { expect, test } from '@playwright/test';

const SITES = [
    { name: 'web', port: 4321, heading: 'Aluplast (sitio institucional)' },
    { name: 'design', port: 4322, heading: 'Aluplast Design' },
    { name: 'admin', port: 4323, heading: 'Ingresar a la administración' }
] as const;

for (const { name, port, heading } of SITES) {
    test(`${name} renders its first page without external requests`, async ({ page }) => {
        const external: string[] = [];
        await page.route('**/*', async (route) => {
            const url = new URL(route.request().url());
            if (url.hostname === '127.0.0.1') return route.continue();
            external.push(url.href);
            return route.abort();
        });

        const response = await page.goto(`http://127.0.0.1:${port}/`);
        await page.waitForLoadState('networkidle');

        expect(response?.status()).toBe(200);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
        expect(external).toEqual([]);
    });
}

test('api answers liveness and readiness', async ({ request }) => {
    const health = await request.get('http://127.0.0.1:4324/health');
    const ready = await request.get('http://127.0.0.1:4324/ready');

    expect(health.status()).toBe(200);
    expect(ready.status()).toBe(200);
});
