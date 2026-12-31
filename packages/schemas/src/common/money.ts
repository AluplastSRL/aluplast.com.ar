import { z } from 'zod';
import { currencySchema } from '../enums.ts';

/** Amount in minor units (cents). Never a decimal number. */
export const minorAmountSchema = z.int().min(0).max(1_000_000_000_000);

/** Amount with its currency. */
export const moneySchema = z.object({ amount: minorAmountSchema, currency: currencySchema });
export type Money = z.infer<typeof moneySchema>;

/** Price columns. `null` means that there is no price, which is different from zero. */
export const priceFields = {
    priceAmount: minorAmountSchema.nullable(),
    currency: currencySchema.nullable(),
    /** `null` while the client has not confirmed whether taxes are included. */
    taxIncluded: z.boolean().nullable()
};

/** An amount without currency, or a currency without amount, is ambiguous. */
export function hasCompletePrice(value: {
    readonly priceAmount?: number | null;
    readonly currency?: string | null;
}): boolean {
    return (value.priceAmount ?? null) === null
        ? (value.currency ?? null) === null
        : (value.currency ?? null) !== null;
}
