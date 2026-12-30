import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { z } from 'zod';

const pageSchema = z.object({
    url: z.string(),
    status: z.number().int(),
    location: z.string().nullable(),
    fetchedAt: z.iso.datetime(),
    body: z.string()
});
/** Response kept on disk as evidence and as a checkpoint. */
export type StoredPage = z.infer<typeof pageSchema>;

/** SHA-256 of a text, in hex. */
export const sha256 = ({ text }: { readonly text: string }): string =>
    createHash('sha256').update(text).digest('hex');

/** Disk checkpoint, one file per URL. */
export interface PageStore {
    readonly load: (input: { readonly url: string }) => Promise<StoredPage | null>;
    readonly save: (input: { readonly page: StoredPage }) => Promise<void>;
}

/** Writes through a temporary file so an interruption never truncates output. */
export const writeAtomic = async (input: {
    readonly path: string;
    readonly text: string;
}): Promise<void> => {
    await mkdir(dirname(input.path), { recursive: true });
    const temporary = `${input.path}.tmp`;
    await writeFile(temporary, input.text, 'utf8');
    await rename(temporary, input.path);
};

/** Creates the checkpoint store rooted at `dir`. */
export const createPageStore = ({ dir }: { readonly dir: string }): PageStore => {
    const pathOf = (url: string): string => join(dir, `${sha256({ text: url })}.json`);
    return {
        load: async ({ url }) => {
            const path = pathOf(url);
            return existsSync(path)
                ? pageSchema.parse(JSON.parse(await readFile(path, 'utf8')))
                : null;
        },
        save: async ({ page }) =>
            writeAtomic({ path: pathOf(page.url), text: JSON.stringify(page) })
    };
};
