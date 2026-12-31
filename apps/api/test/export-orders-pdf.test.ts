import { describe, expect, it } from 'vitest';
import type { ExportedOrder } from '../src/features/orders/export-orders.ts';
import { splitProducts, toPdf, toPdfText } from '../src/features/orders/export-orders-pdf.ts';

const order: ExportedOrder = {
    reference: 'ALU-2027-000001',
    date: '01/01/27, 10:00',
    site: 'Design',
    status: 'Nuevo',
    outcome: null,
    seller: null,
    customerName: 'Persona Ficticia',
    customerEmail: 'persona@example.com',
    customerPhone: '+54 345 555-0100',
    customerLocality: 'Localidad',
    customerType: 'Particular',
    companyName: null,
    taxId: null,
    projectAddress: null,
    products: ['1 x Producto'],
    total: '',
    message: null
};

const countPages = (file: Uint8Array): number =>
    Buffer.from(file)
        .toString('latin1')
        .match(/\/Type \/Page\b/g)?.length ?? 0;

describe('orders in PDF', () => {
    it('keeps the Spanish characters and replaces the ones that cannot be drawn', () => {
        expect(toPdfText('Ñandú Ávila «m²» € 😀\t漢')).toBe('Ñandú Ávila «m²» € ? ?');
        expect(toPdfText('A\u0301')).toBe('Á');
    });

    it('never loses a product when it splits a long order', () => {
        const products = ['a', 'b', 'c', 'd', 'e'];

        const parts = splitProducts({ products, fits: (text) => text.length <= 3 });

        expect(parts).toEqual(['a\nb', 'c\nd', 'e']);
    });

    it('writes a file without orders', async () => {
        const file = await toPdf({ orders: [] });

        expect(Buffer.from(file.subarray(0, 5)).toString()).toBe('%PDF-');
        expect(countPages(file)).toBe(1);
    });

    it('fits the longest texts that the API accepts in the expected pages', async () => {
        const long = 'W'.repeat(200);
        const extreme = {
            ...order,
            seller: long,
            customerName: long,
            companyName: long,
            customerLocality: long,
            customerEmail: `${long}@example.com`
        };

        const file = await toPdf({ orders: [extreme, order] });

        // Title, then the long order in its own page: nothing overflows to an extra one.
        expect(countPages(file)).toBeLessThanOrEqual(3);
    });
});
