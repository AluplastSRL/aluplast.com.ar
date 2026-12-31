import { z } from 'zod';
import { singleLine } from './fields.ts';

export const MEASURE_UNITS = ['mm', 'cm', 'm', 'kg', 'deg'] as const;
export const measureUnitSchema = z.enum(MEASURE_UNITS);
export type MeasureUnit = z.infer<typeof measureUnitSchema>;

const label = singleLine({ max: 120 });
const amount = z.number().min(0).max(1_000_000);

/**
 * A measure as published. `text` keeps a value that could not be interpreted, so no
 * number is ever invented.
 */
export const measureSchema = z.discriminatedUnion('kind', [
    z.strictObject({
        kind: z.literal('set'),
        label,
        values: z.array(amount).min(1).max(50),
        unit: measureUnitSchema
    }),
    z
        .strictObject({
            kind: z.literal('range'),
            label,
            min: amount,
            max: amount,
            unit: measureUnitSchema
        })
        .refine((value) => value.min <= value.max, {
            path: ['max'],
            message: 'Must not be lower than min'
        }),
    z.strictObject({
        kind: z.literal('text'),
        label,
        text: singleLine({ max: 300 })
    })
]);
export type Measure = z.infer<typeof measureSchema>;

/** Rows measured together, such as the widths and heights of one opening system. */
export const specificationGroupSchema = z.strictObject({
    title: singleLine({ max: 200 }).nullable(),
    measures: z.array(measureSchema).min(1).max(50)
});
export type SpecificationGroup = z.infer<typeof specificationGroupSchema>;

/** Commercial highlight. Some published features have text but no title. */
export const featureSchema = z.strictObject({
    title: singleLine({ max: 200 }).nullable(),
    text: z.string().trim().min(1).max(2000)
});
export type Feature = z.infer<typeof featureSchema>;
