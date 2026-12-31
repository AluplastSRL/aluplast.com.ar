import { randomUUID } from 'node:crypto';
import { auditEvents, emailOutbox, orderItems, orders } from '@repo/db';
import {
    auditListResponseSchema,
    type EmailOutboxResponse,
    emailOutboxListResponseSchema,
    type FinishAdminResponse,
    type LineAdminResponse,
    type OrderAdminDetail,
    orderAdminDetailSchema,
    orderInsertResponseSchema,
    orderListResponseSchema,
    type ProductAdminResponse
} from '@repo/schemas';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { processOutbox, startEmailWorker } from '../src/features/emails/email-worker.ts';
import { toCsvCell } from '../src/features/orders/export-orders.ts';
import { createPanel, createTestApi, type Panel, type TestApi } from './support.ts';

let api: TestApi;
let admin: Panel;
let seller: Panel;
let other: Panel;
let sellers: { id: string }[];
let count = 0;

beforeAll(async () => {
    api = await createTestApi();
    const users = await Promise.all([
        api.createUser('admin'),
        api.createUser('comercial'),
        api.createUser('comercial')
    ]);
    [admin, seller, other] = users.map(({ cookie }) => createPanel({ api, cookie })) as [
        Panel,
        Panel,
        Panel
    ];
    sellers = users.slice(1);
});
afterAll(async () => api.drop());

const unique = (name: string) => {
    count += 1;
    return `${name}-${count}`;
};
const customer = {
    name: 'Persona Ficticia',
    email: 'persona@example.com',
    phone: '+54 11 5555 0000',
    locality: 'Localidad',
    type: 'individual'
};
const addProduct = async (showsPrice = true) => {
    const slug = unique('producto');
    const { id } = await admin<ProductAdminResponse>('POST', '/products', {
        name: slug,
        showsPrice
    });
    const publication = { site: 'institutional', slug, categoryIds: [] };
    await admin('POST', `/products/${id}/publications`, publication);
    await admin('POST', `/products/${id}/publications/institutional/publish`);
    return { id, slug };
};
const addVariant = async (productId: string, values: object = {}) => {
    const { variants } = await admin<ProductAdminResponse>(
        'POST',
        `/products/${productId}/variants`,
        {
            name: 'Estándar',
            availability: 'available',
            finishIds: [],
            priceAmount: 150_050,
            currency: 'ARS',
            ...values
        }
    );
    return variants.at(-1)?.id ?? '';
};
const build = (items: object[], values: object = {}) => ({
    site: 'institutional',
    idempotencyKey: randomUUID(),
    customer,
    items,
    ...values
});
const send = async (body: object, headers = {}) =>
    api.request('/api/v1/orders', { method: 'POST', body, headers });
/** Sends an order and returns it as the panel sees it. */
const place = async (items?: object[], values: object = {}): Promise<OrderAdminDetail> => {
    const wanted = items ?? [{ productId: (await addProduct()).id, quantity: 1 }];
    const response = await send(build(wanted, values));
    const { reference } = orderInsertResponseSchema.parse(await response.json());
    const [order] = await api.db.select().from(orders).where(eq(orders.reference, reference));
    return orderAdminDetailSchema.parse(await admin('GET', `/orders/${order?.id}`));
};

describe('order reception', () => {
    it('calculates the prices in the server and keeps a copy of what was offered', async () => {
        const { id, slug } = await addProduct();
        const variantId = await addVariant(id);

        const order = await place([{ productId: id, variantId, quantity: 3 }]);
        await admin('PATCH', `/products/${id}`, { name: 'Otro nombre' });
        await admin('PATCH', `/products/${id}/variants/${variantId}`, {
            priceAmount: 1,
            currency: 'ARS'
        });
        const later = await admin<OrderAdminDetail>('GET', `/orders/${order.id}`);

        expect(order).toMatchObject({
            status: 'new',
            assignee: null,
            itemCount: 1,
            hasUnpricedItems: false,
            referenceTotals: [{ amount: 450_150, currency: 'ARS' }],
            events: [{ type: 'created', actor: null }]
        });
        expect(order.items[0]?.snapshot).toMatchObject({
            productName: slug,
            variantName: 'Estándar'
        });
        expect(later.items).toEqual(order.items);
    });

    it('rejects a price sent by the customer', async () => {
        const { id } = await addProduct();
        const item = { productId: id, quantity: 1, unitPriceAmount: 1 };

        expect((await send(build([item]))).status).toBe(400);
    });

    it('keeps the copy when the product is deleted for good', async () => {
        const { id, slug } = await addProduct();
        const order = await place([{ productId: id, quantity: 1 }]);

        await admin('DELETE', `/products/${id}`);
        await admin('POST', `/products/${id}/purge`);
        const later = await admin<OrderAdminDetail>('GET', `/orders/${order.id}`);

        expect(later.items[0]).toMatchObject({ productId: null, snapshot: { productName: slug } });
    });

    it('does not reveal nor save prices of products that do not show them', async () => {
        const { id } = await addProduct(false);
        const variantId = await addVariant(id);

        const order = await place([{ productId: id, variantId, quantity: 1 }]);

        expect(order.items[0]).toMatchObject({ unitPriceAmount: null, currency: null });
        expect(order).toMatchObject({ referenceTotals: [], hasUnpricedItems: true });
    });

    it('accepts only what the site offers', async () => {
        const [own, foreign] = [await addProduct(), await addProduct()];
        const variantId = await addVariant(foreign.id);
        const unavailable = await addVariant(own.id, { availability: 'unavailable' });
        const { id: hidden } = await admin<{ id: string }>('POST', '/products', { name: 'Oculto' });
        const item = { productId: own.id, quantity: 1 };

        const statuses = await Promise.all(
            [
                [{ ...item, variantId }],
                [{ ...item, variantId: unavailable }],
                [{ ...item, productId: hidden }],
                [{ ...item, modelId: randomUUID() }],
                [{ ...item, configuration: { lineId: randomUUID() } }],
                [{ ...item, configuration: { finishIds: [randomUUID()] } }],
                [{ ...item, quantity: 0 }],
                []
            ].map(async (items) => (await send(build(items))).status)
        );
        const design = await send(build([item], { site: 'design' }));

        expect(statuses).toEqual(Array(8).fill(400));
        expect(design.status).toBe(400);
    });

    it('marks as special a combination that is not offered as a variant', async () => {
        const { id } = await addProduct();
        const slug = unique('linea');
        const line = await admin<LineAdminResponse>('POST', '/lines', { name: slug, slug });
        await admin('POST', `/lines/${line.id}/publish`);
        const finish = await admin<FinishAdminResponse>('POST', '/finishes', {
            kind: 'structure',
            name: 'Blanco',
            slug: unique('blanco')
        });
        await admin('POST', `/finishes/${finish.id}/publish`);
        const { lines } = await admin<ProductAdminResponse>('POST', `/products/${id}/lines`, {
            lineId: line.id
        });
        await admin('PUT', `/products/${id}/finishes`, {
            finishes: [{ finishId: finish.id, productLineId: lines[0]?.id }]
        });
        await addVariant(id);
        const finishIds = [finish.id];
        const item = { productId: id, quantity: 1 };

        const order = await place([
            { ...item, configuration: { lineId: line.id, finishIds, widthMm: 1200 } }
        ]);
        // That color is not offered outside its line.
        const loose = await send(build([{ ...item, configuration: { finishIds } }]));

        expect(order.items[0]).toMatchObject({
            isSpecial: true,
            unitPriceAmount: null,
            configuration: { widthMm: 1200 },
            snapshot: { lineName: slug, finishes: [{ kind: 'structure', name: 'Blanco' }] }
        });
        expect(loose.status).toBe(400);
    });

    it('asks to consult the price of a color that defines another variant', async () => {
        const { id } = await addProduct();
        const addColor = async () => {
            const name = unique('tela');
            const { id: finishId } = await admin<FinishAdminResponse>('POST', '/finishes', {
                kind: 'fabric',
                name,
                slug: name
            });
            await admin('POST', `/finishes/${finishId}/publish`);
            return finishId;
        };
        const [leather, linen] = [await addColor(), await addColor()];
        await admin('PUT', `/products/${id}/finishes`, {
            finishes: [leather, linen].map((finishId) => ({ finishId, productLineId: null }))
        });
        const base = await addVariant(id, { priceAmount: 100 });
        await addVariant(id, { priceAmount: 100_000, finishIds: [leather] });
        const item = { productId: id, variantId: base, quantity: 1 };

        const order = await place([
            { ...item, configuration: { finishIds: [leather] } },
            { ...item, configuration: { finishIds: [linen] } }
        ]);
        const both = await send(
            build([{ ...item, configuration: { finishIds: [leather, linen] } }])
        );

        expect(order.items).toMatchObject([
            { isSpecial: true, unitPriceAmount: null },
            { isSpecial: false, unitPriceAmount: 100 }
        ]);
        expect(order).toMatchObject({ hasUnpricedItems: true });
        expect(both.status).toBe(400);
        const { cookie } = await api.createUser('comercial');
        const path = `/api/v1/admin/orders/export?q=${order.reference}`;
        expect(await (await api.request(path, { cookie })).text()).toContain(
            '"ARS 1,00 (parcial)"'
        );
    });

    it('shows totals larger than any single price', async () => {
        const { id } = await addProduct();
        const variantId = await addVariant(id, { priceAmount: 200_000_000 });

        // `place` checks the answer with its schema.
        const order = await place([{ productId: id, variantId, quantity: 9999 }]);

        expect(order.referenceTotals).toEqual([{ amount: 1_999_800_000_000, currency: 'ARS' }]);
    });

    it('is saved once although it is sent several times', async () => {
        const { id } = await addProduct();
        const body = build([{ productId: id, quantity: 1 }]);

        const responses = await Promise.all([send(body), send(body), send(body)]);
        const receipts = await Promise.all(responses.map((response) => response.json()));
        await admin('DELETE', `/products/${id}`);
        const retried = await send(body);
        const changed = await send({ ...body, message: 'Otro contenido' });

        expect(new Set(receipts.map((receipt) => JSON.stringify(receipt))).size).toBe(1);
        expect(await retried.json()).toEqual(receipts[0]);
        expect(changed.status).toBe(409);
        const saved = await api.db
            .select()
            .from(orders)
            .where(eq(orders.idempotencyKey, body.idempotencyKey));
        expect(saved).toHaveLength(1);
        const items = await api.db.select().from(orderItems).where(eq(orderItems.productId, id));
        expect(items).toHaveLength(1);
        const mails = await api.db
            .select()
            .from(emailOutbox)
            .where(eq(emailOutbox.dedupeKey, `order_copy:${saved[0]?.id}`));
        expect(mails).toHaveLength(1);
    });

    it('discards the ones that fill the hidden field, with a normal answer', async () => {
        const { id } = await addProduct();
        const body = build([{ productId: id, quantity: 1 }], { website: 'https://spam.example' });

        const response = await send(body);

        orderInsertResponseSchema.parse(await response.json());
        const saved = await api.db
            .select()
            .from(orders)
            .where(eq(orders.idempotencyKey, body.idempotencyKey));
        expect(saved).toHaveLength(0);
    });

    it('limits the orders of one address', async () => {
        const { id } = await addProduct();
        const statuses: number[] = [];
        for (let sent = 0; sent < 11; sent += 1) {
            const body = build([{ productId: id, quantity: 1 }]);
            statuses.push((await send(body, { 'x-test-ip': '192.0.2.1' })).status);
        }

        expect(statuses).toEqual([...Array(10).fill(200), 429]);
    });

    it('leaves no personal data in the logs nor in the audit', async () => {
        const order = await place();
        await seller('POST', `/orders/${order.id}/take`);
        await seller('POST', `/orders/${order.id}/notes`, { note: 'Llamar a Persona Ficticia' });

        const audit = JSON.stringify(await admin('GET', `/audit-events?entityId=${order.id}`));
        for (const text of [api.logs.join('\n'), audit]) {
            expect(text).not.toMatch(/Persona Ficticia|persona@example\.com|5555 0000/);
        }
    });
});

describe('order follow-up', () => {
    it('goes from new to closed and can be reopened', async () => {
        const { id } = await place();
        const path = `/orders/${id}`;

        await seller('POST', `${path}/close`, { outcome: 'sale' }, 409);
        await seller('POST', `${path}/take`);
        await other('POST', `${path}/take`, undefined, 409);
        await other('POST', `${path}/close`, { outcome: 'sale' }, 403);
        await other('POST', `${path}/notes`, { note: 'Conozco al cliente' });
        const closed = await seller('POST', `${path}/close`, { outcome: 'sale', note: 'Listo' });
        await seller(
            'POST',
            `${path}/assign`,
            {
                assigneeId: sellers[1]?.id,
                previousAssigneeId: sellers[0]?.id
            },
            409
        );
        const reopened = await admin<OrderAdminDetail>('POST', `${path}/reopen`);

        expect(orderAdminDetailSchema.parse(closed)).toMatchObject({
            status: 'closed',
            outcome: 'sale'
        });
        expect(reopened).toMatchObject({ status: 'in_progress', outcome: null, closedAt: null });
        expect(reopened.events.map((event) => event.type)).toEqual([
            'created',
            'taken',
            'note',
            'closed',
            'reopened'
        ]);
    });

    it('belongs to one seller even if two take it at the same time', async () => {
        const { id } = await place();
        const take = async (panel: Panel) =>
            panel('POST', `/orders/${id}/take`).then(
                () => 'taken',
                () => 'rejected'
            );

        const results = await Promise.all([take(seller), take(other)]);

        expect(results.sort()).toEqual(['rejected', 'taken']);
    });

    it('is reassigned by its seller or an administrator, only to who can follow it', async () => {
        const { id } = await place();
        const editor = await api.createUser('user');
        const path = `/orders/${id}/assign`;
        const [first, second] = sellers;

        await seller('POST', path, { assigneeId: first?.id, previousAssigneeId: null }, 403);
        const assigned = await admin<OrderAdminDetail>('POST', path, {
            assigneeId: first?.id,
            previousAssigneeId: null
        });
        await other(
            'POST',
            path,
            {
                assigneeId: second?.id,
                previousAssigneeId: first?.id
            },
            403
        );
        await seller('POST', path, { assigneeId: editor.id, previousAssigneeId: first?.id }, 400);
        const moved = await seller<OrderAdminDetail>('POST', path, {
            assigneeId: second?.id,
            previousAssigneeId: first?.id
        });
        const invited = await admin<{ user: { id: string } }>('POST', '/users', {
            name: 'Sin contraseña',
            email: 'invitado@example.com',
            role: 'comercial'
        });
        await admin(
            'POST',
            path,
            {
                assigneeId: invited.user.id,
                previousAssigneeId: second?.id
            },
            400
        );
        const options = await seller<{ items: { id: string }[] }>('GET', '/orders/assignees');

        expect(assigned).toMatchObject({ status: 'in_progress', assigneeId: first?.id });
        expect(moved.assignee?.id).toBe(second?.id);
        expect(moved.events.map((event) => event.assignee?.id)).toEqual([
            undefined,
            first?.id,
            second?.id
        ]);
        expect(options.items.some((item) => item.id === editor.id)).toBe(false);
    });

    it('is not assigned over a change that the person did not see', async () => {
        const { id } = await place();
        const [first, second] = sellers;
        await seller('POST', `/orders/${id}/take`);

        await admin(
            'POST',
            `/orders/${id}/assign`,
            { assigneeId: second?.id, previousAssigneeId: null },
            409
        );
        const later = await admin<OrderAdminDetail>('GET', `/orders/${id}`);

        expect(later.assigneeId).toBe(first?.id);
    });

    it('is found by its filters and closed to editors', async () => {
        const order = await place(undefined, { customer: { ...customer, name: 'Única' } });
        const editor = createPanel({ api, cookie: (await api.createUser('user')).cookie });
        const search = async (query: string) =>
            orderListResponseSchema.parse(await seller('GET', `/orders?${query}`));

        const byName = await search('q=única');
        const free = await search('assignee=none&status=new&pageSize=100');
        const old = await search('to=2020-01-01T00:00:00.000Z');

        expect(byName.items.map((item) => item.id)).toEqual([order.id]);
        expect(free.items.some((item) => item.id === order.id)).toBe(true);
        expect(old.total).toBe(0);
        await editor('GET', '/orders', undefined, 403);
        await editor('GET', '/orders/export', undefined, 403);
        await editor('GET', '/orders/export-pdf', undefined, 403);
    });
});

describe('order export', () => {
    it('downloads the filtered orders as PDF and records who took them', async () => {
        const { reference } = await place();
        const { cookie, id } = await api.createUser('comercial');

        const response = await api.request(`/api/v1/admin/orders/export-pdf?q=${reference}`, {
            cookie
        });
        const bytes = new Uint8Array(await response.arrayBuffer());
        const [event] = await api.db.select().from(auditEvents).where(eq(auditEvents.actorId, id));

        expect(response.headers.get('content-type')).toBe('application/pdf');
        expect(response.headers.get('content-disposition')).toMatch(/pedidos-[\d-]+\.pdf"$/);
        expect(Buffer.from(bytes.subarray(0, 5)).toString()).toBe('%PDF-');
        expect(event).toMatchObject({
            action: 'export',
            changes: { orders: { from: null, to: 1 }, format: { from: null, to: 'pdf' } }
        });
    });

    it('downloads the filtered orders and neutralizes formulas', async () => {
        const name = '=HYPERLINK("https://spam.example")';
        const { reference } = await place(undefined, {
            customer: { ...customer, name },
            message: 'Primera línea\nSegunda; con "comillas"'
        });
        const { cookie } = await api.createUser('comercial');

        const response = await api.request(`/api/v1/admin/orders/export?q=${reference}`, {
            cookie
        });
        const bytes = new Uint8Array(await response.clone().arrayBuffer());
        const text = await response.text();

        expect(response.headers.get('content-type')).toBe('text/csv; charset=utf-8');
        expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
        expect(text).toContain(`"${reference}"`);
        expect(text).toContain(`"'=HYPERLINK(""https://spam.example"")"`);
        expect(text).toContain('"Primera línea\nSegunda; con ""comillas"""');
        expect(text.split('\r\n')).toHaveLength(3);
        const audit = auditListResponseSchema.parse(
            await admin('GET', '/audit-events?action=export')
        );
        expect(audit.items[0]?.changes).toEqual({
            orders: { from: null, to: 1 },
            format: { from: null, to: 'csv' }
        });
    });

    it.each([
        ['+54 11', `"'+54 11"`],
        ['  @x', `"'  @x"`],
        ['-1', `"'-1"`],
        ['normal', '"normal"'],
        [null, '""']
    ])('writes %j as a safe cell', (value, expected) => {
        expect(toCsvCell(value)).toBe(expected);
    });
});

describe('pending emails', () => {
    it('finish the current batch before stopping', async () => {
        await place();
        let finish: (() => void) | undefined;
        const sender = {
            send: () =>
                new Promise<void>((resolve) => {
                    finish = resolve;
                })
        };
        const { db, logger } = api.services;
        const worker = startEmailWorker({ db, logger, sender, everyMs: 5 });
        await vi.waitFor(() => expect(finish).toBeDefined());

        let hasStopped = false;
        const stopping = worker.stop().then(() => {
            hasStopped = true;
        });
        await new Promise((resolve) => setTimeout(resolve, 50));
        const before = hasStopped;
        const release = setInterval(() => finish?.(), 2);
        await stopping;
        clearInterval(release);

        expect(before).toBe(false);
        expect(hasStopped).toBe(true);
    });

    const mailsOf = async (orderId: string) =>
        (await api.db.select().from(emailOutbox)).filter((row) => row.payload.orderId === orderId);
    const clear = async () => processOutbox({ db: api.db, sender: { send: async () => {} } });

    it('are one for each recipient and are sent once by simultaneous processes', async () => {
        while ((await clear()).sent > 0);
        const { id } = await place();
        const sent: string[] = [];
        const sender = {
            send: async ({ recipient }: { recipient: string }) => {
                sent.push(recipient);
            }
        };

        await Promise.all([1, 2, 3].map(() => processOutbox({ db: api.db, sender })));

        expect(sent.sort()).toEqual(['persona@example.com', 'ventas@example.com']);
        expect((await mailsOf(id)).every((mail) => mail.status === 'sent')).toBe(true);
    });

    it('are tried again later and an administrator can retry a failed one', async () => {
        while ((await clear()).sent > 0);
        const { id } = await place();
        const sender = {
            send: async () => {
                throw new TypeError('rejected persona@example.com');
            }
        };
        const makeDue = () =>
            api.db.update(emailOutbox).set({ nextAttemptAt: '2020-01-01T00:00:00.000Z' });

        await processOutbox({ db: api.db, sender });
        const [waiting] = await mailsOf(id);
        const early = await processOutbox({ db: api.db, sender });
        for (let attempt = 0; attempt < 5; attempt += 1) {
            await makeDue();
            await processOutbox({ db: api.db, sender });
        }
        const list = await admin('GET', '/email-outbox?status=failed');
        const failed = emailOutboxListResponseSchema.parse(list).items;
        const retried = await admin<EmailOutboxResponse>(
            'POST',
            `/email-outbox/${failed[0]?.id}/retry`
        );
        await admin('POST', `/email-outbox/${failed[0]?.id}/retry`, undefined, 409);

        expect(waiting).toMatchObject({ status: 'pending', attempts: 1, lastError: 'TypeError' });
        expect(early).toEqual({ sent: 0, failed: 0 });
        expect(failed).toHaveLength(2);
        expect(failed[0]).toMatchObject({ status: 'failed', attempts: 6 });
        expect(retried).toMatchObject({ status: 'pending', attempts: 0 });
        await seller('GET', '/email-outbox', undefined, 403);
        await seller('GET', '/audit-events', undefined, 403);
    });
});

describe('export limit', () => {
    it('counts both formats together and each user apart', async () => {
        const { cookie } = await api.createUser('comercial');
        const other = await api.createUser('comercial');
        const send = (format: string, session: string) =>
            api.request(`/api/v1/admin/orders/${format}`, { cookie: session });
        for (let sent = 0; sent < 10; sent += 1) {
            const { status } = await send(sent % 2 === 0 ? 'export' : 'export-pdf', cookie);
            expect(status).toBe(200);
        }

        const rejected = await send('export', cookie);

        expect(rejected.status).toBe(429);
        expect(rejected.headers.get('retry-after')).not.toBeNull();
        expect((await send('export', other.cookie)).status).toBe(200);
    });
});
