import { type BrowserContext, test as base, expect, type Page } from '@playwright/test';

/** Administrator created by `run.ts` for this execution. */
export const ADMIN = {
    email: process.env.E2E_ADMIN_EMAIL ?? '',
    password: process.env.E2E_ADMIN_PASSWORD ?? ''
};

/** Seller created by `run.ts` for this execution. */
export const SELLER = {
    email: process.env.E2E_SELLER_EMAIL ?? '',
    password: process.env.E2E_SELLER_PASSWORD ?? ''
};

/** Session of the administrator, saved by `session.setup.ts` in the temporary folder. */
export const ADMIN_SESSION = `${process.env.E2E_MEDIA_DIRECTORY ?? '.'}/admin-session.json`;

/** Sessions of the other two roles, created by `run.ts`. */
export const EDITOR_SESSION = ADMIN_SESSION.replace('admin-', 'user-');
export const SELLER_SESSION = ADMIN_SESSION.replace('admin-', 'comercial-');

export const PANEL_URL = 'http://127.0.0.1:4323';
export const API_URL = 'http://127.0.0.1:4324/api/v1';

/** Picture of one pixel. */
export const PICTURE = {
    name: 'foto.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==',
        'base64'
    )
};

/** Test that also fails if the content policy of the panel blocks something that a page uses. */
export const test = base.extend<{ readonly blockedContent: undefined }>({
    blockedContent: [
        async ({ browser, context }, use) => {
            const blocked: string[] = [];
            const watch = (opened: BrowserContext) => {
                opened.on('console', (message) => {
                    if (message.text().includes('Content Security Policy')) {
                        blocked.push(message.text());
                    }
                });
            };
            watch(context);
            // Those that the test opens for another person.
            browser.on('context', watch);
            await use(undefined);
            browser.off('context', watch);
            expect(blocked).toEqual([]);
        },
        { auto: true }
    ]
});

/** Fills the sign-in form that is already open. */
export async function fillSignIn({
    page,
    email,
    password
}: {
    readonly page: Page;
    readonly email: string;
    readonly password: string;
}): Promise<void> {
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Ingresar a la administración'
    );
    await page.getByLabel('Correo').fill(email);
    await page.getByLabel('Contraseña', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Ingresar' }).click();
}
