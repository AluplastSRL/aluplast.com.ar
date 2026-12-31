import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import * as schemas from '../src/index.ts';

const all = Object.entries<unknown>(schemas).filter(
    (entry): entry is [string, z.ZodType] => entry[1] instanceof z.ZodType
);
const named = (pattern: RegExp) => all.filter(([name]) => pattern.test(name));

describe('schema contracts', () => {
    it.each(named(/InsertSchema$|InviteSchema$/))('%s rejects unknown fields', (_name, schema) => {
        const result = schema.safeParse({ unexpectedField: true });

        const codes = result.error?.issues.map((issue) => issue.code) ?? [];
        // Discriminated unions stop at the missing discriminator.
        expect(codes.some((code) => code === 'unrecognized_keys' || code === 'invalid_union')).toBe(
            true
        );
    });

    it.each(named(/UpdateSchema$/))('%s rejects an empty change', (_name, schema) => {
        expect(schema.safeParse({}).success).toBe(false);
    });

    it.each([
        ['categoryUpdateSchema', schemas.categoryUpdateSchema],
        ['lineUpdateSchema', schemas.lineUpdateSchema],
        ['finishUpdateSchema', schemas.finishUpdateSchema],
        ['productUpdateSchema', schemas.productUpdateSchema],
        ['branchUpdateSchema', schemas.branchUpdateSchema],
        ['serviceUpdateSchema', schemas.serviceUpdateSchema]
    ])('%s returns only the fields that were sent', (_name, schema) => {
        expect(schema.parse({ name: 'New name' })).toEqual({ name: 'New name' });
    });

    it.each(named(/(?:Insert|Update)Schema$/))(
        '%s does not let clients set server fields',
        (_n, s) => {
            const json = JSON.stringify(z.toJSONSchema(s, { io: 'input', unrepresentable: 'any' }));

            for (const field of ['"createdAt"', '"deletedAt"', '"status"', '"payloadHash"']) {
                expect(json).not.toContain(`${field}:`);
            }
        }
    );

    it('describes every response as JSON Schema with unique identifiers', () => {
        const ids = all.map(([, schema]) => schema.meta()?.id).filter((id) => id !== undefined);

        expect(new Set(ids).size).toBe(ids.length);
        for (const [, schema] of named(/ResponseSchema$|DetailSchema$/)) {
            expect(() => z.toJSONSchema(schema)).not.toThrow();
        }
    });

    it.each(named(/Public(?:List)?ResponseSchema$/))(
        '%s hides internal fields',
        (_name, schema) => {
            const json = JSON.stringify(z.toJSONSchema(schema));

            for (const field of [
                'legacyUrl',
                'storageKey',
                'originalName',
                'sku',
                'deletedAt',
                'status'
            ]) {
                expect(json).not.toContain(`"${field}"`);
            }
        }
    );
});
