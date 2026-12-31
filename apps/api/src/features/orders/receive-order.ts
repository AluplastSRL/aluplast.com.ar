import { createHash } from 'node:crypto';
import { type Database, emailOutbox, orderEvents, orderItems, orders } from '@repo/db';
import type { OrderInsert, OrderInsertResponse } from '@repo/schemas';
import { eq, sql } from 'drizzle-orm';
import type { AppServices } from '../../core/context.ts';
import { ApiError } from '../../core/errors.ts';
import { firstOr404 } from '../../core/query.ts';
import { stableJson } from '../../core/stable-json.ts';
import { prepareItems } from './order-items.ts';

/** Year of the reference, in the time zone of the company. */
const yearFormat = new Intl.DateTimeFormat('en', {
    year: 'numeric',
    timeZone: 'America/Argentina/Buenos_Aires'
});

function formatReference({ number, date }: { readonly number: number; readonly date: Date }) {
    return `ALU-${yearFormat.format(date)}-${String(number).padStart(6, '0')}`;
}

/** Identifies the content of an order, whatever the order of its fields. */
function hashOrder({ input }: { readonly input: OrderInsert }): string {
    const { idempotencyKey: _key, website: _website, ...content } = input;
    return createHash('sha256').update(stableJson(content)).digest('hex');
}

/** Receipt of an order that was already saved with the same key, or `null`. */
async function findReceipt({
    db,
    key,
    payloadHash
}: {
    readonly db: Database;
    readonly key: string;
    readonly payloadHash: string;
}): Promise<OrderInsertResponse | null> {
    const [saved] = await db.select().from(orders).where(eq(orders.idempotencyKey, key));
    if (saved === undefined) return null;
    if (saved.payloadHash !== payloadHash) {
        throw new ApiError({
            code: 'conflict',
            message: 'The idempotency key was used with another content'
        });
    }
    return { reference: saved.reference, receivedAt: saved.createdAt };
}

/**
 * Saves an order with its items, its first event and its pending emails, all or nothing.
 * Repeating the key returns the same receipt, also if both requests are simultaneous.
 */
export async function receiveOrder({
    services: { db, config, logger },
    input
}: {
    readonly services: Pick<AppServices, 'db' | 'config' | 'logger'>;
    readonly input: OrderInsert;
}): Promise<OrderInsertResponse> {
    if (input.website) {
        // An automated sender receives a normal answer, so it does not try another way.
        logger.warn({ message: 'Order discarded by the hidden field' });
        const now = new Date();
        return {
            reference: formatReference({ number: 0, date: now }),
            receivedAt: now.toISOString()
        };
    }
    const payloadHash = hashOrder({ input });
    const key = input.idempotencyKey;
    // Before validating: the retry of a saved order is valid even if the catalog changed.
    const previous = await findReceipt({ db, key, payloadHash });
    if (previous !== null) return previous;

    const { site, customer } = input;
    return db.transaction(async (tx) => {
        const items = await prepareItems({ db: tx, site, items: input.items });
        const [next] = await tx.execute<{ number: string }>(
            sql`select nextval('order_reference_seq') as number`
        );
        const reference = formatReference({ number: Number(next?.number), date: new Date() });
        const [order] = await tx
            .insert(orders)
            .values({
                reference,
                site,
                customerName: customer.name,
                customerEmail: customer.email,
                customerPhone: customer.phone,
                customerLocality: customer.locality,
                customerType: customer.type,
                companyName: customer.companyName ?? null,
                taxId: customer.taxId ?? null,
                projectAddress: customer.projectAddress ?? null,
                message: input.message ?? null,
                idempotencyKey: key,
                payloadHash
            })
            .onConflictDoNothing({ target: orders.idempotencyKey })
            .returning();
        if (order === undefined) {
            const saved = await findReceipt({ db: tx, key, payloadHash });
            return firstOr404(saved === null ? [] : [saved]);
        }
        const orderId = order.id;
        await tx.insert(orderItems).values(items.map((item) => ({ ...item, orderId })));
        await tx.insert(orderEvents).values({ orderId, type: 'created' });
        await tx.insert(emailOutbox).values([
            ...[...new Set(config.orderRecipients)].map((recipient) => ({
                kind: 'order_notification' as const,
                recipient,
                payload: { orderId },
                dedupeKey: `order_notification:${orderId}:${recipient}`
            })),
            {
                kind: 'order_copy' as const,
                recipient: customer.email,
                payload: { orderId },
                dedupeKey: `order_copy:${orderId}`
            }
        ]);
        return { reference, receivedAt: order.createdAt };
    });
}
