import { type Database, orders } from '@repo/db';
import {
    CUSTOMER_TYPE_LABELS,
    type Money,
    ORDER_OUTCOME_LABELS,
    ORDER_STATUS_LABELS,
    type OrderExportQuery,
    SITE_LABELS
} from '@repo/schemas';
import { count } from 'drizzle-orm';
import { recordAudit } from '../../core/audit.ts';
import { invalidField } from '../../core/errors.ts';
import { orderFilters, readItems, readOrders, sumReferencePrices } from './orders.service.ts';

const MAX_ROWS = 5000;

const HEADER = [
    'Referencia',
    'Fecha',
    'Sitio',
    'Estado',
    'Resultado',
    'Vendedor',
    'Cliente',
    'Correo',
    'Teléfono',
    'Localidad',
    'Tipo',
    'Empresa',
    'CUIT',
    'Dirección de obra',
    'Productos',
    'Total de referencia',
    'Mensaje'
];

const dateFormat = new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'short',
    timeStyle: 'short',
    hour12: false,
    timeZone: 'America/Argentina/Buenos_Aires'
});
const amountFormat = new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: 2,
    useGrouping: false
});

/**
 * One cell of the file. A text that a spreadsheet would run as a formula is preceded by
 * an apostrophe: customers write these values.
 */
export function toCsvCell(value: string | null): string {
    const text = value ?? '';
    const safe = /^\s*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text) ? `'${text}` : text;
    return `"${safe.replaceAll('"', '""')}"`;
}

const formatTotals = (totals: readonly Money[]) =>
    totals
        .map(({ amount, currency }) => `${currency} ${amountFormat.format(amount / 100)}`)
        .join(' + ');

/** Exports the filtered orders as CSV for a spreadsheet in Spanish. */
export async function exportOrders({
    db,
    actorId,
    query
}: {
    readonly db: Database;
    readonly actorId: string;
    readonly query: OrderExportQuery;
}): Promise<string> {
    const where = orderFilters({ query });
    const [total] = await db.select({ value: count() }).from(orders).where(where);
    if ((total?.value ?? 0) > MAX_ROWS) {
        throw invalidField({
            path: 'from',
            message: `Choose a range with up to ${MAX_ROWS} orders`
        });
    }
    const rows = await readOrders({ db, where, limit: MAX_ROWS });
    const items = await readItems({ db, orderIds: rows.map((row) => row.id) });
    const itemsByOrder = new Map<string, typeof items>();
    for (const item of items) {
        const own = itemsByOrder.get(item.orderId);
        if (own === undefined) itemsByOrder.set(item.orderId, [item]);
        else own.push(item);
    }
    const lines = rows.map((order) => {
        const own = itemsByOrder.get(order.id) ?? [];
        const products = own.map(({ quantity, snapshot }) => {
            const detail = [
                snapshot.modelCode ?? snapshot.modelName,
                snapshot.variantName,
                snapshot.lineName,
                ...snapshot.finishes.map((finish) => finish.name)
            ].filter((text) => text !== null);
            const suffix = detail.length === 0 ? '' : ` (${detail.join(', ')})`;
            return `${quantity} x ${snapshot.productName}${suffix}`;
        });
        const priced = own.filter((item) => item.unitPriceAmount !== null).length;
        const isPartial = priced > 0 && priced < own.length;
        return [
            order.reference,
            dateFormat.format(new Date(order.createdAt)),
            SITE_LABELS[order.site],
            ORDER_STATUS_LABELS[order.status],
            order.outcome === null ? null : ORDER_OUTCOME_LABELS[order.outcome],
            order.assignee?.name ?? null,
            order.customerName,
            order.customerEmail,
            order.customerPhone,
            order.customerLocality,
            CUSTOMER_TYPE_LABELS[order.customerType],
            order.companyName,
            order.taxId,
            order.projectAddress,
            products.join(' / '),
            formatTotals(sumReferencePrices(own)) + (isPartial ? ' (parcial)' : ''),
            order.message
        ];
    });
    await recordAudit({
        db,
        actorId,
        action: 'export',
        entity: 'order',
        entityId: null,
        changes: { orders: { from: null, to: rows.length } }
    });
    // The mark makes spreadsheets read the accents correctly.
    return `\uFEFF${[HEADER, ...lines].map((line) => line.map(toCsvCell).join(';')).join('\r\n')}\r\n`;
}
