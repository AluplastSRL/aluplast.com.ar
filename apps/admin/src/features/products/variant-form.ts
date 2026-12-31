import {
    moneySchema,
    type ProductAdminResponse,
    type ProductVariantAdminResponse,
    productVariantSchema
} from '@repo/schemas';
import { z } from 'zod';
import { formResolver } from '../../lib/form-messages.ts';

const { name, sku, productLineId, availability, taxIncluded } = productVariantSchema.shape;

/** Variant as it is edited: the amount and its currency are a single value. */
const variantFormSchema = z.object({
    name,
    sku,
    productLineId,
    availability,
    finishIds: z.array(z.uuid()).max(2),
    price: moneySchema.nullable(),
    taxIncluded
});
export type VariantValues = z.infer<typeof variantFormSchema>;

export const variantResolver = formResolver({ schema: variantFormSchema });

/** Values of the form. A new one promises nothing until somebody says so. */
export function toVariantValues(
    row: ProductVariantAdminResponse | ProductAdminResponse | null
): VariantValues {
    const variant = row !== null && 'availability' in row ? row : null;
    const { priceAmount: amount = null, currency = null } = variant ?? {};
    return {
        name: variant?.name ?? null,
        sku: variant?.sku ?? null,
        productLineId: variant?.productLineId ?? null,
        availability: variant?.availability ?? 'consult_only',
        finishIds: variant?.finishIds ?? [],
        price: amount === null || currency === null ? null : { amount, currency },
        taxIncluded: variant?.taxIncluded ?? null
    };
}

/** Body for the API, which stores the amount and the currency apart but asks for both. */
export function toVariantBody({ price, ...values }: Partial<VariantValues>): object {
    if (price === undefined) return values;
    return { ...values, priceAmount: price?.amount ?? null, currency: price?.currency ?? null };
}
