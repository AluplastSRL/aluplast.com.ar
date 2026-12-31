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

        const parts = splitProducts({ products, heightOf: () => 10, maxHeight: 25 });

        expect(parts).toEqual(['a\nb', 'c\nd', 'e']);
    });

    it('writes a file without orders', async () => {
        const file = await toPdf({ orders: [] });

        expect(Buffer.from(file.subarray(0, 5)).toString()).toBe('%PDF-');
        expect(countPages(file)).toBe(1);
    });

    const long = 'W'.repeat(200);

    it('keeps in one row the longest customer that the API accepts', async () => {
        const extreme = {
            ...order,
            seller: long,
            customerName: long,
            companyName: long,
            customerLocality: long,
            customerEmail: `${long}@example.com`
        };

        // Both orders fit below the title: an overflow would add a page.
        expect(countPages(await toPdf({ orders: [extreme] }))).toBe(1);
    });

    it('continues in other pages an order with the most products and the longest names', async () => {
        const products = Array.from({ length: 50 }, () => `1 x ${long} (${long})`);
        const file = await toPdf({ orders: [{ ...order, products }] });
        const [one, five] = await Promise.all(
            [1, 5].map((amount) =>
                toPdf({ orders: [{ ...order, products: products.slice(0, amount) }] })
            )
        );

        expect(countPages(one ?? file)).toBe(1);
        expect(countPages(five ?? file)).toBeGreaterThan(1);
        expect(countPages(file)).toBeGreaterThan(countPages(five ?? file) * 4);
    });
});
