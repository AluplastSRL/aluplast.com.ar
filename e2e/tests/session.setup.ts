import { expect, test } from '@playwright/test';
import { ADMIN, ADMIN_SESSION, fillSignIn, PANEL_URL } from './support.ts';

test('the administrator signs in', async ({ page }) => {
    await page.goto(PANEL_URL);
    await fillSignIn({ page, ...ADMIN });
    await expect(page.getByRole('navigation', { name: 'Secciones' })).toBeVisible();
    await page.context().storageState({ path: ADMIN_SESSION });
});
