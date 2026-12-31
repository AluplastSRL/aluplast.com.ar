import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { z } from 'zod';
import {
    assetRecordSchema,
    contentRecordSchema,
    normalizedProductSchema,
    rawProductSchema
} from '../schemas.ts';

/** Extracted data of the old site, already validated. */
export interface Manifests {
    readonly rawProducts: readonly z.infer<typeof rawProductSchema>[];
    readonly products: readonly z.infer<typeof normalizedProductSchema>[];
    readonly content: readonly z.infer<typeof contentRecordSchema>[];
    readonly assets: readonly z.infer<typeof assetRecordSchema>[];
}

/** Reads the files that `legacy:extract` writes. */
export async function readManifests({ dir }: { readonly dir: string }): Promise<Manifests> {
    const read = async <TSchema extends z.ZodType>(
        name: string,
        schema: TSchema
    ): Promise<z.infer<TSchema>[]> =>
        (await readFile(join(dir, name), 'utf8'))
            .split('\n')
            .filter((line) => line !== '')
            .map((line) => schema.parse(JSON.parse(line)));
    const [rawProducts, products, content, assets] = await Promise.all([
        read('products.raw.jsonl', rawProductSchema),
        read('products.normalized.jsonl', normalizedProductSchema),
        read('content.jsonl', contentRecordSchema),
        read('assets.jsonl', assetRecordSchema)
    ]);
    return { rawProducts, products, content, assets };
}
