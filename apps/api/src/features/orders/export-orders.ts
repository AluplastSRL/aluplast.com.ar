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

/** Most orders in one file. A PDF is for reading or printing, and takes more to write. */
const MAX_ROWS = { csv: 5000, pdf: 1000 } as const;

type ExportFormat = keyof typeof MAX_ROWS;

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

/** Date and time of Argentina. */
export const dateFormat = new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'short',
    timeStyle: 'short',
    hour12: false,
    timeZone: 'America/Argentina/Buenos_Aires'
});
/** A spreadsheet reads the amounts better without the separator of thousands. */
const AMOUNT_FORMATS = {
    csv: new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, useGrouping: false }),
    pdf: new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2 })
} as const;

/**
 * One cell of the file. A text that a spreadsheet would run as a formula is preceded by
 * an apostrophe: customers write these values.
 */
export function toCsvCell(value: string | null): string {
    const text = value ?? '';
    const safe = /^\s*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text) ? `'${text}` : text;
    return `"${safe.replaceAll('"', '""')}"`;
}

const formatTotals = ({
    totals,
    format
}: {
    readonly totals: readonly Money[];
    readonly format: ExportFormat;
}) =>
    totals
        .map(({ amount, currency }) => `${currency} ${AMOUNT_FORMATS[format].format(amount / 100)}`)
        .join(' + ');

/** Values of one order as people read them, for any kind of file. */
export interface ExportedOrder {
    readonly reference: string;
    readonly date: string;
    readonly site: string;
    readonly status: string;
    readonly outcome: string | null;
    readonly seller: string | null;
    readonly customerName: string;
    readonly customerEmail: string;
    readonly customerPhone: string;
    readonly customerLocality: string;
    readonly customerType: string;
    readonly companyName: string | null;
    readonly taxId: string | null;
    readonly projectAddress: string | null;
    readonly products: readonly string[];
    readonly total: string;
    readonly message: string | null;
}

/** Reads the filtered orders for a file and records in the audit who took them. */
export async function readExport({
    db,
    actorId,
    query,
    format
}: {
    readonly db: Database;
    readonly actorId: string;
    readonly query: OrderExportQuery;
    readonly format: ExportFormat;
}): Promise<ExportedOrder[]> {
    const maxRows = MAX_ROWS[format];
    const where = orderFilters({ query });
    const [total] = await db.select({ value: count() }).from(orders).where(where);
    if ((total?.value ?? 0) > maxRows) {
        throw invalidField({
            path: 'from',
            message: `Choose a range with up to ${maxRows} orders`
        });
    }
    const rows = await readOrders({ db, where, limit: maxRows });
    const items = await readItems({ db, orderIds: rows.map((row) => row.id) });
    const itemsByOrder = new Map<string, typeof items>();
    for (const item of items) {
        const own = itemsByOrder.get(item.orderId);
        if (own === undefined) itemsByOrder.set(item.orderId, [item]);
        else own.push(item);
    }
    const exported = rows.map((order) => {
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
        return {
            reference: order.reference,
            date: dateFormat.format(new Date(order.createdAt)),
            site: SITE_LABELS[order.site],
            status: ORDER_STATUS_LABELS[order.status],
            outcome: order.outcome === null ? null : ORDER_OUTCOME_LABELS[order.outcome],
            seller: order.assignee?.name ?? null,
            customerName: order.customerName,
            customerEmail: order.customerEmail,
            customerPhone: order.customerPhone,
            customerLocality: order.customerLocality,
            customerType: CUSTOMER_TYPE_LABELS[order.customerType],
            companyName: order.companyName,
            taxId: order.taxId,
            projectAddress: order.projectAddress,
            products,
            total:
                formatTotals({ totals: sumReferencePrices(own), format }) +
                (isPartial ? ' (parcial)' : ''),
            message: order.message
        };
    });
    await recordAudit({
        db,
        actorId,
        action: 'export',
        entity: 'order',
        entityId: null,
        changes: { orders: { from: null, to: rows.length }, format: { from: null, to: format } }
    });
    return exported;
}

/** Writes the orders as CSV for a spreadsheet in Spanish. */
export function toCsv({ orders: rows }: { readonly orders: readonly ExportedOrder[] }): string {
    const lines = rows.map((order) => [
        order.reference,
        order.date,
        order.site,
        order.status,
        order.outcome,
        order.seller,
        order.customerName,
        order.customerEmail,
        order.customerPhone,
        order.customerLocality,
        order.customerType,
        order.companyName,
        order.taxId,
        order.projectAddress,
        order.products.join(' / '),
        order.total,
        order.message
    ]);
    // The mark makes spreadsheets read the accents correctly.
    return `\uFEFF${[HEADER, ...lines].map((line) => line.map(toCsvCell).join(';')).join('\r\n')}\r\n`;
}
