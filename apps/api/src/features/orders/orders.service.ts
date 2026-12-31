import { accounts, type Database, orderEvents, orderItems, orders, users } from '@repo/db';
import {
    type Money,
    type OrderAdminDetail,
    type OrderAdminResponse,
    type OrderAssign,
    type OrderClose,
    type OrderEventData,
    type OrderEventType,
    type OrderExportQuery,
    type OrderListQuery,
    roleHasPermission
} from '@repo/schemas';
import {
    and,
    asc,
    count,
    desc,
    eq,
    gte,
    inArray,
    isNotNull,
    isNull,
    lt,
    type SQL,
    sql
} from 'drizzle-orm';
import { recordAudit } from '../../core/audit.ts';
import type { Actor } from '../../core/context.ts';
import { ApiError, invalidField } from '../../core/errors.ts';
import { containsText, firstOr404, pageWindow } from '../../core/query.ts';

type OrderRow = typeof orders.$inferSelect;

const itemCount = sql<number>`(select count(*)::int from order_items i where i.order_id = ${orders.id})`;

/** Conditions shared by the list and the export. */
export function orderFilters({ query }: { readonly query: OrderExportQuery }): SQL | undefined {
    const { q, site, status, outcome, assignee, from, to } = query;
    return and(
        containsText({
            columns: [
                orders.reference,
                orders.customerName,
                orders.customerEmail,
                orders.customerPhone,
                orders.companyName
            ],
            text: q
        }),
        site && eq(orders.site, site),
        status && eq(orders.status, status),
        outcome && eq(orders.outcome, outcome),
        assignee === undefined
            ? undefined
            : assignee === 'none'
              ? isNull(orders.assigneeId)
              : eq(orders.assigneeId, assignee),
        from === undefined ? undefined : gte(orders.createdAt, from),
        to === undefined ? undefined : lt(orders.createdAt, to)
    );
}

/** Removes the data that only the server uses. */
function toOrder({
    order: { idempotencyKey: _key, payloadHash: _hash, ...order },
    assignee,
    items
}: {
    readonly order: OrderRow;
    readonly assignee: { readonly id: string; readonly name: string } | null;
    readonly items: number;
}): OrderAdminResponse {
    return { ...order, assignee, itemCount: items };
}

const columns = { order: orders, assignee: { id: users.id, name: users.name }, items: itemCount };

/** Reads orders, most recent first. */
export async function readOrders({
    db,
    where,
    limit,
    offset = 0
}: {
    readonly db: Database;
    readonly where: SQL | undefined;
    readonly limit: number;
    readonly offset?: number;
}): Promise<OrderAdminResponse[]> {
    const rows = await db
        .select(columns)
        .from(orders)
        .leftJoin(users, eq(users.id, orders.assigneeId))
        .where(where)
        .orderBy(desc(orders.createdAt), desc(orders.id))
        .limit(limit)
        .offset(offset);
    return rows.map(toOrder);
}

/** Lists the orders. Every seller sees all of them. */
export async function listOrders({
    db,
    query
}: {
    readonly db: Database;
    readonly query: OrderListQuery;
}) {
    const where = orderFilters({ query });
    const [items, [total]] = await Promise.all([
        readOrders({ db, where, ...pageWindow(query) }),
        db.select({ value: count() }).from(orders).where(where)
    ]);
    return { items, total: total?.value ?? 0, page: query.page, pageSize: query.pageSize };
}

/** Adds the items that have a price, one total per currency. */
export function sumReferencePrices(
    items: readonly {
        readonly quantity: number;
        readonly unitPriceAmount: number | null;
        readonly currency: Money['currency'] | null;
    }[]
): Money[] {
    const totals = new Map<Money['currency'], number>();
    for (const { quantity, unitPriceAmount, currency } of items) {
        if (unitPriceAmount === null || currency === null) continue;
        totals.set(currency, (totals.get(currency) ?? 0) + unitPriceAmount * quantity);
    }
    return [...totals].map(([currency, amount]) => ({ amount, currency }));
}

/** Complete order with its items and its history. */
export async function getOrder({
    db,
    id
}: {
    readonly db: Database;
    readonly id: string;
}): Promise<OrderAdminDetail> {
    const [found, items, events] = await Promise.all([
        readOrders({ db, where: eq(orders.id, id), limit: 1 }),
        db
            .select()
            .from(orderItems)
            .where(eq(orderItems.orderId, id))
            .orderBy(asc(orderItems.position)),
        db
            .select({ event: orderEvents, actor: { id: users.id, name: users.name } })
            .from(orderEvents)
            .leftJoin(users, eq(users.id, orderEvents.actorId))
            .where(eq(orderEvents.orderId, id))
            .orderBy(asc(orderEvents.createdAt), asc(orderEvents.id))
    ]);
    const ids = events.flatMap(({ event }) => event.data?.assigneeId ?? []);
    const people = await db
        .select({ id: users.id, name: users.name })
        .from(users)
        .where(inArray(users.id, ids));
    return {
        ...firstOr404(found),
        items,
        events: events.map(({ event, actor }) => ({
            ...event,
            actor,
            assignee: people.find((person) => person.id === event.data?.assigneeId) ?? null
        })),
        referenceTotals: sumReferencePrices(items),
        hasUnpricedItems: items.some((item) => item.unitPriceAmount === null)
    };
}

interface OrderAction {
    readonly db: Database;
    readonly actor: Actor;
    readonly id: string;
}

/** Applies one step of the follow-up, with its event and its audit, on a locked order. */
async function changeOrder({
    db,
    actor,
    id,
    run
}: OrderAction & {
    readonly run: (input: { readonly tx: Database; readonly order: OrderRow }) => Promise<{
        readonly type: Exclude<OrderEventType, 'created'>;
        readonly values?: Partial<typeof orders.$inferInsert>;
        readonly note?: string | null;
        readonly data?: OrderEventData;
    }>;
}): Promise<OrderAdminDetail> {
    await db.transaction(async (tx) => {
        const order = firstOr404(
            await tx.select().from(orders).where(eq(orders.id, id)).for('update')
        );
        const { type, values = {}, note = null, data = null } = await run({ tx, order });
        await tx
            .update(orders)
            .set({ ...values, updatedAt: new Date().toISOString() })
            .where(eq(orders.id, id));
        await tx.insert(orderEvents).values({ orderId: id, type, actorId: actor.id, note, data });
        // The text of a note stays in the history of the order: it can name the customer.
        const action = (
            {
                taken: 'take',
                assigned: 'assign',
                closed: 'close',
                reopened: 'reopen',
                note: 'update'
            } as const
        )[type];
        await recordAudit({ db: tx, actorId: actor.id, action, entity: 'order', entityId: id });
    });
    return getOrder({ db, id });
}

function assertStatus({
    order,
    status
}: {
    readonly order: OrderRow;
    readonly status: OrderRow['status'];
}): void {
    if (order.status !== status) {
        throw new ApiError({ code: 'conflict', message: `The order is ${order.status}` });
    }
}

/** Only an administrator or the assigned seller decides over an order. */
function assertCanManage({ order, actor }: { readonly order: OrderRow; readonly actor: Actor }) {
    if (actor.role !== 'admin' && order.assigneeId !== actor.id) {
        throw new ApiError({
            code: 'forbidden',
            message: 'Only an administrator or the assigned seller can do it'
        });
    }
}

/** Takes a new order. If two sellers try at the same time, only the first one gets it. */
export const takeOrder = (action: OrderAction) =>
    changeOrder({
        ...action,
        run: async ({ order }) => {
            assertStatus({ order, status: 'new' });
            const { id: assigneeId } = action.actor;
            const takenAt = new Date().toISOString();
            return {
                type: 'taken',
                values: { status: 'in_progress', assigneeId, takenAt },
                data: { assigneeId }
            };
        }
    });

/** People who can receive an order: they can sign in and have permission to follow it. */
export async function listAssignees({ db }: { readonly db: Database }) {
    const rows = await db
        .select({ id: users.id, name: users.name, role: users.role })
        .from(users)
        .innerJoin(
            accounts,
            and(
                eq(accounts.userId, users.id),
                eq(accounts.providerId, 'credential'),
                isNotNull(accounts.password)
            )
        )
        .where(isNull(users.disabledAt))
        .orderBy(asc(users.name));
    return rows
        .filter(({ role }) => roleHasPermission({ role, permission: 'orders:write' }))
        .map(({ id, name }) => ({ id, name }));
}

export const assignOrder = ({
    input: { assigneeId, previousAssigneeId },
    ...action
}: OrderAction & { readonly input: OrderAssign }) =>
    changeOrder({
        ...action,
        run: async ({ tx, order }) => {
            assertCanManage({ order, actor: action.actor });
            if (order.status === 'closed' || order.assigneeId === assigneeId) {
                throw new ApiError({ code: 'conflict', message: 'Nothing to assign' });
            }
            if (order.assigneeId !== previousAssigneeId) {
                throw new ApiError({ code: 'conflict', message: 'The seller changed' });
            }
            const candidates = await listAssignees({ db: tx });
            if (!candidates.some((candidate) => candidate.id === assigneeId)) {
                throw invalidField({ path: 'assigneeId', message: 'Must be an active seller' });
            }
            const takenAt = order.takenAt ?? new Date().toISOString();
            return {
                type: 'assigned',
                values: { status: 'in_progress', assigneeId, takenAt },
                data: { assigneeId }
            };
        }
    });

export const closeOrder = ({
    input: { outcome, note },
    ...action
}: OrderAction & { readonly input: OrderClose }) =>
    changeOrder({
        ...action,
        run: async ({ order }) => {
            assertStatus({ order, status: 'in_progress' });
            assertCanManage({ order, actor: action.actor });
            return {
                type: 'closed',
                values: { status: 'closed', outcome, closedAt: new Date().toISOString() },
                note: note ?? null,
                data: { outcome }
            };
        }
    });

export const reopenOrder = (action: OrderAction) =>
    changeOrder({
        ...action,
        run: async ({ order }) => {
            assertStatus({ order, status: 'closed' });
            assertCanManage({ order, actor: action.actor });
            return {
                type: 'reopened',
                values: { status: 'in_progress', outcome: null, closedAt: null }
            };
        }
    });

/** Adds a note to the history. Every seller can do it. */
export const addNote = ({ note, ...action }: OrderAction & { readonly note: string }) =>
    changeOrder({ ...action, run: async () => ({ type: 'note', note }) });

/** Items of several orders, for the export. */
export async function readItems({
    db,
    orderIds
}: {
    readonly db: Database;
    readonly orderIds: readonly string[];
}) {
    return db
        .select()
        .from(orderItems)
        .where(inArray(orderItems.orderId, [...orderIds]))
        .orderBy(asc(orderItems.orderId), asc(orderItems.position));
}
