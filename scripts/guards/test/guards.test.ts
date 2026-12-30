import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type GuardName, runGuard } from '../src/guards.ts';

const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url));
let root = '';

/** Writes a fixture file below the temporary repository root. */
function addFile({ path, content }: { readonly path: string; readonly content: string }): void {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
}

/** Runs the command line entry point and returns its exit code. */
function exitCode({ name }: { readonly name: GuardName }): number | null {
    return spawnSync(process.execPath, [cli, name, root]).status;
}

beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'guards-'));
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('Cloudinary SDK isolation', () => {
    it('fails when an application imports the SDK', () => {
        addFile({ path: 'apps/web/src/upload.ts', content: "import x from 'cloudinary';" });

        expect(runGuard({ name: 'sdk', root })).toHaveLength(1);
        expect(exitCode({ name: 'sdk' })).toBe(1);
    });

    it('passes when only the media package imports the SDK', () => {
        addFile({ path: 'packages/media/src/server.ts', content: "import x from 'cloudinary';" });

        expect(exitCode({ name: 'sdk' })).toBe(0);
    });
});

describe('provider URLs in source', () => {
    it.each([
        'https://res.cloudinary.com/demo/image/upload/a.jpg',
        'https://api.brevo.com/v3/smtp/email',
        'https://api.mercadopago.com/v1/payments',
        'https://account.r2.cloudflarestorage.com/bucket'
    ])('fails on %s', (url) => {
        addFile({ path: 'apps/api/src/call.ts', content: `fetch('${url}');` });

        expect(exitCode({ name: 'urls' })).toBe(1);
    });

    it('passes on the URL template of the media adapter', () => {
        const template = ['`https://res.cloudinary.com/$', '{cloudName}/image/upload`'].join('');
        addFile({ path: 'packages/media/src/url.ts', content: `export const u = ${template};` });

        expect(exitCode({ name: 'urls' })).toBe(0);
    });
});

describe('coerced booleans', () => {
    it('fails on z.coerce.boolean and passes on z.stringbool', () => {
        addFile({ path: 'apps/api/src/a.ts', content: 'z.stringbool();' });
        expect(exitCode({ name: 'booleans' })).toBe(0);

        addFile({ path: 'apps/api/src/b.ts', content: 'z.coerce.boolean();' });
        expect(exitCode({ name: 'booleans' })).toBe(1);
    });
});

describe('provider URLs in build output', () => {
    beforeEach(() => {
        for (const app of ['web', 'design', 'admin', 'api']) {
            addFile({ path: `apps/${app}/dist/server.mjs`, content: 'export {};' });
        }
    });

    it('fails on a literal provider URL', () => {
        addFile({
            path: 'apps/web/dist/client/page.js',
            content: 'const a="https://res.cloudinary.com/demo/x.jpg";'
        });

        expect(exitCode({ name: 'build' })).toBe(1);
    });

    it('passes on clean output', () => {
        addFile({ path: 'apps/web/dist/client/page.js', content: 'const a="/placeholder.svg";' });

        expect(exitCode({ name: 'build' })).toBe(0);
    });

    it('fails when one application was not built', () => {
        rmSync(join(root, 'apps/admin/dist'), { recursive: true });

        expect(() => runGuard({ name: 'build', root })).toThrow('No build output found for admin');
    });
});
