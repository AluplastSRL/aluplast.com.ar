import type { CurrentUserResponse } from '@repo/schemas';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { orderStepsFor } from '../src/features/orders/order-permissions.ts';
import { describeEvent, describeItem } from '../src/features/orders/order-texts.ts';
import { orderFiltersSchema, toOrderQuery } from '../src/features/orders/orders.api.ts';
import { downloadFile } from '../src/lib/api-client.ts';
import { startOfDay } from '../src/lib/dates.ts';
import { formatMoney } from '../src/lib/money.ts';

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.head.innerHTML = '';
});

const seller: CurrentUserResponse = {
    id: '0190a0a0-0000-7000-8000-000000000001',
    name: 'Vendedora',
    email: 'ventas@example.com',
    role: 'comercial',
    permissions: ['orders:read', 'orders:write']
};

describe('order filters', () => {
    it('ignores what is not valid in the address', () => {
        const filters = orderFiltersSchema.parse({ estado: 'x', desde: 'ayer', page: 0, q: 'ana' });

        expect(filters).toEqual({ q: 'ana' });
    });

    it('covers whole days of Argentina, with the last one included', () => {
        const query = toOrderQuery({ filters: { desde: '2026-12-31', hasta: '2026-12-31' } });

        expect(query).toMatchObject({
            from: '2026-12-31T03:00:00.000Z',
            to: '2027-01-01T03:00:00.000Z'
        });
    });

    it('waits for the complete year', () => {
        const query = toOrderQuery({ filters: { desde: '0202-12-31' } });

        expect(query.from).toBeUndefined();
        expect(startOfDay({ day: 'x' })).toBeUndefined();
    });
});

describe('order steps', () => {
    it('let any seller take a new order, and only the assigned one decide over it', () => {
        const fresh = orderStepsFor({ user: seller, order: { status: 'new', assigneeId: null } });
        const own = orderStepsFor({
            user: seller,
            order: { status: 'in_progress', assigneeId: seller.id }
        });
        const foreign = orderStepsFor({
            user: seller,
            order: { status: 'in_progress', assigneeId: 'other' }
        });

        expect(fresh).toMatchObject({ canTake: true, canAssign: false, canClose: false });
        expect(own).toMatchObject({ canTake: false, canAssign: true, canClose: true });
        expect(foreign).toMatchObject({ canAssign: false, canClose: false, canAddNote: true });
    });

    it('let an administrator reopen the order of another person', () => {
        const steps = orderStepsFor({
            user: { ...seller, role: 'admin' },
            order: { status: 'closed', assigneeId: 'other' }
        });

        expect(steps).toMatchObject({ canReopen: true, canAssign: false, canClose: false });
    });
});

describe('order texts', () => {
    it('describe only what was chosen', () => {
        const texts = describeItem({
            item: {
                snapshot: {
                    productName: 'Ventana',
                    productSlug: 'ventana',
                    modelCode: 'EJ-1',
                    modelName: null,
                    variantName: null,
                    lineName: 'Línea A',
                    finishes: [{ kind: 'fabric', name: 'Lino' }]
                },
                configuration: { widthMm: 1200, heightMm: 900 }
            }
        });

        expect(texts).toEqual([
            'Modelo: EJ-1',
            'Línea: Línea A',
            'Tela: Lino',
            'Medidas: ancho 1200 mm, alto 900 mm'
        ]);
    });

    it('tell who did what', () => {
        const [ana, luz] = [
            { id: 'a', name: 'Ana' },
            { id: 'l', name: 'Luz' }
        ];
        const event = {
            id: 'e',
            orderId: 'o',
            actorId: 'a',
            note: null,
            data: null,
            createdAt: '2026-12-31T03:00:00.000Z',
            actor: ana,
            assignee: null
        };

        expect(describeEvent({ ...event, type: 'assigned', assignee: luz })).toBe(
            'Ana asignó el pedido a Luz'
        );
        expect(describeEvent({ ...event, type: 'assigned', assignee: ana })).toBe(
            'Ana se asignó el pedido'
        );
        expect(describeEvent({ ...event, type: 'closed', data: { outcome: 'no_sale' } })).toBe(
            'Ana cerró el pedido: no venta'
        );
    });

    it('write prices as in Argentina', () => {
        const text = formatMoney({ amount: 12_345_600, currency: 'ARS' });

        expect(text.replaceAll(/\s/g, ' ')).toBe('$ 123.456,00');
    });
});

describe('downloadFile', () => {
    it('explains the failure instead of saving it as a file', async () => {
        document.head.innerHTML = '<meta name="api-url" content="http://127.0.0.1:4324">';
        const body = { error: { code: 'validation_failed', message: 'x' } };
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(body, { status: 400 })));
        const click = vi.spyOn(HTMLAnchorElement.prototype, 'click');

        const download = downloadFile({ path: '/x', fileName: 'x.csv' });

        await expect(download).rejects.toMatchObject({ code: 'validation_failed' });
        expect(click).not.toHaveBeenCalled();
    });
});
