import { orderInsertSchema } from '@repo/schemas';
import { describe, expect, it } from 'vitest';
import {
    addLine,
    countUnits,
    explainProblem,
    MAX_QUANTITY,
    type OrderLine,
    parseOrder,
    removeSent,
    toCustomer,
    toMillimetres,
    toOrderItems
} from '../src/lib/order.ts';

const ID = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const line = (values: Partial<OrderLine> = {}): OrderLine => ({
    product: { id: ID, slug: 'puerta', name: 'Puerta', image: null },
    quantity: 1,
    modelId: null,
    variantId: null,
    lineId: null,
    finishIds: [],
    widthMm: 900,
    heightMm: null,
    summary: ['ancho 90 cm'],
    ...values
});

describe('the order kept in the browser', () => {
    it('reads what it saved and drops what is not a product', () => {
        const lines = [line(), line({ finishIds: [OTHER] })];
        const broken = [{}, null, { ...line(), quantity: 0 }, { ...line(), product: {} }];

        expect(parseOrder({ saved: JSON.stringify([...lines, ...broken]) })).toEqual(lines);
        expect(['{', '{}', null].map((saved) => parseOrder({ saved }))).toEqual([[], [], []]);
    });

    it('joins the same product with the same choices', () => {
        const saved = [line({ quantity: 2, finishIds: [ID, OTHER] })];

        const same = addLine({ lines: saved, line: line({ finishIds: [OTHER, ID], quantity: 3 }) });
        const different = addLine({ lines: same, line: line({ widthMm: 1000 }) });

        expect(same.map(({ quantity }) => quantity)).toEqual([5]);
        expect(different).toHaveLength(2);
        expect(countUnits({ lines: different })).toBe(6);
        const full = addLine({ lines: [line({ quantity: MAX_QUANTITY })], line: line() });
        expect(full[0]?.quantity).toBe(MAX_QUANTITY);
    });

    it('keeps what was added while the order was being sent', () => {
        const sent = [line({ quantity: 2 }), line({ widthMm: 800 })];
        const lines = [line({ quantity: 5 }), line({ widthMm: 800 }), line({ widthMm: 700 })];

        const left = removeSent({ lines, sent });

        expect(left.map(({ widthMm, quantity }) => [widthMm, quantity])).toEqual([
            [900, 3],
            [700, 1]
        ]);
        expect(removeSent({ lines: sent, sent })).toEqual([]);
    });

    it('reads measures written in centimetres', () => {
        const read = (centimetres: string) => toMillimetres({ centimetres });

        expect(['150', ' 90,5 ', '90.5', '', '0', 'a', '-3'].map(read)).toEqual([
            1500,
            905,
            905,
            null,
            null,
            null,
            null
        ]);
    });
});

describe('sending the order', () => {
    it('builds what the API accepts', () => {
        const fields = new FormData();
        const values = {
            name: ' Ana Ejemplo ',
            email: 'ana@example.com',
            phone: '(0345) 555-0100',
            locality: 'Concordia',
            companyName: ''
        };
        for (const [name, value] of Object.entries(values)) fields.set(name, value);
        const build = () =>
            orderInsertSchema.parse({
                site: 'institutional',
                idempotencyKey: ID,
                customer: toCustomer({ fields }),
                items: toOrderItems({ lines: [line({ lineId: OTHER, finishIds: [ID] })] })
            });

        expect(build().customer).toMatchObject({ name: 'Ana Ejemplo', type: 'individual' });
        expect(build().items[0]?.configuration).toMatchObject({ lineId: OTHER, widthMm: 900 });
        fields.set('companyName', 'Obras SA');
        expect(build().customer).toMatchObject({ type: 'company', companyName: 'Obras SA' });
    });

    it('explains where the problem is', () => {
        const rejected = (path: string) =>
            explainProblem({ status: 400, body: { error: { fields: [{ path }] } } });

        expect(rejected('items.2.configuration.lineId')).toMatchObject({ line: 2, field: null });
        expect(rejected('customer.phone')).toMatchObject({ line: null, field: 'phone' });
        expect(explainProblem({ status: 429, body: null }).message).toContain('Espere');
        expect(explainProblem({ status: null, body: null }).message).toContain('intente de nuevo');
        expect(explainProblem({ status: 400, body: 'x' })).toMatchObject({
            line: null,
            field: null
        });
    });
});
