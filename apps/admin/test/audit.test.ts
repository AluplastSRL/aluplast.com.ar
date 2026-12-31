import type { AuditEventResponse } from '@repo/schemas';
import { describe, expect, it } from 'vitest';
import { describeChanges, describeSubject } from '../src/features/audit/audit-texts.ts';

const ID = '3f1b0a52-6a0e-4c57-9d5e-0c5f3f6f8a11';

const changesOf = (changes: AuditEventResponse['changes']) => describeChanges({ changes });

describe('describeSubject', () => {
    const live = { id: ID, name: 'Mesa', site: null };
    const inDesign = { ...live, site: 'design' } as const;

    it.each([
        ['product', live, ID, 'Producto: Mesa'],
        ['product_publication', inDesign, ID, 'Producto en un sitio: Mesa (Aluplast Design)'],
        ['partner', { ...live, name: null }, ID, 'Empresa: sin nombre'],
        ['review', { ...live, name: null }, ID, 'Reseña'],
        [
            'site_content',
            { ...inDesign, name: 'hero' },
            ID,
            'Texto de un sitio: Portada (Aluplast Design)'
        ],
        ['email', { ...live, name: 'order_copy' }, ID, 'Correo: Copia al cliente'],
        ['line', null, ID, 'Línea: ya no existe'],
        ['order', null, null, 'Pedido: varios']
    ] as const)('names %s', (entity, subject, entityId, text) => {
        expect(describeSubject({ entity, subject, entityId })).toBe(text);
    });
});

describe('describeChanges', () => {
    it('explains the values in words', () => {
        const changes = changesOf({
            status: { from: 'draft', to: 'published' },
            isFeatured: { from: false, to: true },
            seoTitle: { from: null, to: 'Mesas' },
            year: { from: null, to: 2024 },
            latitude: { from: -34.603722, to: -34.60411 },
            deletedAt: { from: null, to: '2026-03-15T03:00:00.000Z' },
            primaryLink: { from: null, to: { href: '/a/', label: 'Ver' } },
            details: { from: [], to: ['Uno', 'Dos'] },
            unknownField: { from: 'a', to: 'b' }
        });

        expect(changes.map(({ label, from, to }) => [label, from, to])).toEqual([
            ['Estado', 'Borrador', 'Publicado'],
            ['Destacado', 'No', 'Sí'],
            ['Título para buscadores', 'Vacío', 'Mesas'],
            ['Año', 'Vacío', '2024'],
            ['Latitud', '-34,603722', '-34,60411'],
            ['Papelera', 'Vacío', '15/3/26, 00:00'],
            ['Botón principal', 'Vacío', '/a/, Ver'],
            ['Detalles', 'Ninguno', 'Uno\nDos'],
            ['unknownField', 'a', 'b']
        ]);
    });

    it('does not show two equal values as a change', () => {
        const [hidden, variants] = changesOf({
            authorName: { from: null, to: null },
            variants: { from: [{ priceAmount: 1 }], to: [{ priceAmount: 2 }] }
        });

        expect(hidden?.label).toBe('Autor');
        expect(hidden?.note).toContain('privacidad');
        expect(variants?.note).toBe('Cambió: 1 elemento.');
    });
});
