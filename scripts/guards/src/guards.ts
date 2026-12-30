import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/** Guards available from the command line. */
export const GUARD_NAMES = ['sdk', 'urls', 'booleans', 'build'] as const;

export type GuardName = (typeof GUARD_NAMES)[number];

export interface Violation {
    readonly file: string;
    readonly match: string;
}

/** Direct imports of the Cloudinary SDK: only `packages/media` may have them. */
const SDK_IMPORT =
    /(?:from\s*|import\s*\(?\s*|require\s*\(\s*)['"](?:cloudinary|@cloudinary\/[\w-]+)(?:\/[^'"]*)?['"]/;

/**
 * Hard-coded provider endpoints. A delivery URL only matches with a literal cloud name,
 * so the URL template of the media adapter stays legal.
 */
const PROVIDER_URL =
    /res\.cloudinary\.com\/[\w-]+\/|api\.cloudinary\.com|\.r2\.cloudflarestorage\.com|api\.brevo\.com|api\.mercadopago\.com|ingest(?:\.[a-z]{2})?\.sentry\.io|api\.dsnempresas\.com\.ar/;

/** `z.coerce.boolean()` turns the text "false" into true. Use `z.stringbool()` instead. */
const COERCED_BOOLEAN = /\bcoerce\s*\.\s*boolean\s*\(/;

const SOURCE_FILE = /\.(?:ts|tsx|js|mjs|cjs|jsx|astro|css|html|json)$/;
const BUILD_FILE = /\.(?:js|mjs|cjs|css|html|json)$/;
const SKIPPED = new Set(['node_modules', 'dist', '.astro', '.turbo', '.tanstack', 'coverage']);
const APPS = ['web', 'design', 'admin', 'api'];

/** Lists files under a directory, skipping dependency and generated folders. */
function listFiles({
    directory,
    skip
}: {
    readonly directory: string;
    readonly skip: ReadonlySet<string>;
}): string[] {
    if (!existsSync(directory)) return [];
    return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        const path = join(directory, entry.name);
        if (entry.isDirectory()) {
            return skip.has(entry.name) ? [] : listFiles({ directory: path, skip });
        }
        return entry.isFile() ? [path] : [];
    });
}

/** Collects every line of the given files that matches the pattern. */
function scan({
    root,
    files,
    pattern
}: {
    readonly root: string;
    readonly files: readonly string[];
    readonly pattern: RegExp;
}): Violation[] {
    const global = new RegExp(pattern.source, 'g');
    return files.flatMap((file) =>
        [...readFileSync(file, 'utf8').matchAll(global)].map((found) => ({
            file: relative(root, file).split(sep).join('/'),
            match: found[0]
        }))
    );
}

/** Source files of applications and packages, excluding tests. */
function sourceFiles({ root }: { readonly root: string }): string[] {
    const skip = new Set([...SKIPPED, 'test', 'tests']);
    return ['apps', 'packages']
        .flatMap((folder) => listFiles({ directory: join(root, folder), skip }))
        .filter((file) => SOURCE_FILE.test(file));
}

/**
 * Runs one guard against a repository root and returns its violations. The build guard
 * throws when there is no build output, for any application, so it can never pass without looking at all of them.
 */
export function runGuard({
    name,
    root
}: {
    readonly name: GuardName;
    readonly root: string;
}): Violation[] {
    if (name === 'sdk') {
        const allowed = join(root, 'packages', 'media') + sep;
        const files = sourceFiles({ root }).filter((file) => !file.startsWith(allowed));
        return scan({ root, files, pattern: SDK_IMPORT });
    }
    if (name === 'urls') {
        return scan({ root, files: sourceFiles({ root }), pattern: PROVIDER_URL });
    }

    if (name === 'booleans') {
        return scan({ root, files: sourceFiles({ root }), pattern: COERCED_BOOLEAN });
    }

    const files = APPS.flatMap((app) => {
        const output = join(root, 'apps', app, 'dist');
        const built = listFiles({ directory: output, skip: new Set() }).filter((file) =>
            BUILD_FILE.test(file)
        );
        if (built.length === 0) {
            throw new Error(`No build output found for ${app}; run the build first`);
        }
        return built;
    });
    return scan({ root, files, pattern: PROVIDER_URL });
}
