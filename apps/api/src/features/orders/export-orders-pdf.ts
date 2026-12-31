import { setImmediate } from 'node:timers/promises';
import { PDFDocument, registerStdFonts } from 'pdfkit';
import Helvetica from 'pdfkit/standard-fonts/Helvetica';
import HelveticaBold from 'pdfkit/standard-fonts/HelveticaBold';
import { dateFormat, type ExportedOrder } from './export-orders.ts';

// The fonts travel inside the bundle: the image has no installed packages.
registerStdFonts(Helvetica, HelveticaBold);

const REGULAR = 'Helvetica';
const BOLD = 'Helvetica-Bold';
const TEXT_SIZE = 8;
const PADDING = 4;
const MARGIN = 36;
const COLORS = { ink: '#1b1e21', muted: '#5a6168', line: '#d9dde1', header: '#eceef0' } as const;

/** Columns with their width in points. Together they fill a horizontal A4 page. */
const COLUMNS = [
    { header: 'Pedido', width: 90 },
    { header: 'Estado', width: 80 },
    { header: 'Vendedor', width: 90 },
    { header: 'Cliente', width: 180 },
    { header: 'Productos', width: 229 },
    { header: 'Total de referencia', width: 100 }
] as const;
const PRODUCTS = 4;
const TABLE_WIDTH = COLUMNS.reduce((total, { width }) => total + width, 0);
const textWidth = (column: number): number => (COLUMNS[column]?.width ?? 0) - PADDING * 2;

interface DrawnRow {
    readonly texts: readonly string[];
    readonly isHeader?: boolean;
}

/** Longest work, in milliseconds, before letting the server attend other requests. */
const MAX_WORK_MS = 15;

/**
 * Text that the standard fonts can draw: they have the Western European characters. Any
 * other one, such as an emoji, becomes a question mark.
 */
export function toPdfText(value: string): string {
    return value
        .normalize('NFC')
        .replaceAll(/[\t\r\n]+/g, ' ')
        .replaceAll(/[^\u0020-\u007e\u00a0-\u00ff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/gu, '?');
}

/** Joins the values that exist, one in each line. */
const lines = (values: readonly (string | null)[]): string =>
    values
        .filter((value) => value !== null && value !== '')
        .map((value) => toPdfText(value ?? ''))
        .join('\n');

/**
 * Splits the products so that every row fits in one page. Each one is measured once.
 */
export function splitProducts({
    products,
    heightOf,
    maxHeight
}: {
    readonly products: readonly string[];
    readonly heightOf: (product: string) => number;
    readonly maxHeight: number;
}): string[] {
    const parts: string[][] = [[]];
    let used = 0;
    for (const product of products) {
        const height = heightOf(product);
        if (used > 0 && used + height > maxHeight) {
            parts.push([]);
            used = 0;
        }
        parts.at(-1)?.push(product);
        used += height;
    }
    return parts.map((part) => part.join('\n'));
}

/** Writes the orders as a printable list. The message of the customer is not included. */
export async function toPdf({
    orders,
    now = new Date()
}: {
    readonly orders: readonly ExportedOrder[];
    readonly now?: Date;
}): Promise<Uint8Array<ArrayBuffer>> {
    const doc = new PDFDocument({
        size: 'A4',
        layout: 'landscape',
        margins: { top: MARGIN, right: MARGIN, bottom: MARGIN, left: MARGIN },
        bufferPages: true,
        font: REGULAR,
        lang: 'es-AR',
        info: { Title: 'Pedidos de Aluplast' }
    });
    const chunks: Uint8Array[] = [];
    const finished = new Promise<Uint8Array<ArrayBuffer>>((resolve, reject) => {
        doc.on('data', (chunk) => chunks.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);
    });

    doc.fillColor(COLORS.ink).font(BOLD, 16).text('Pedidos');
    const amount = orders.length === 1 ? '1 pedido' : `${orders.length} pedidos`;
    doc.fillColor(COLORS.muted)
        .font(REGULAR, 9)
        .text(`${amount}. Generado el ${dateFormat.format(now)}.`)
        .moveDown();
    doc.fillColor(COLORS.ink).font(REGULAR, TEXT_SIZE);

    const bottom = doc.page.height - MARGIN;
    let y = doc.y;
    const drawRow = ({ texts, isHeader = false }: DrawnRow): void => {
        doc.font(isHeader ? BOLD : REGULAR, TEXT_SIZE);
        const heights = texts.map((text, column) =>
            doc.heightOfString(text, { width: textWidth(column) })
        );
        const height = Math.max(...heights) + PADDING * 2;
        if (!isHeader && y + height > bottom) {
            doc.addPage();
            y = MARGIN;
            drawRow({ texts: COLUMNS.map(({ header }) => header), isHeader: true });
            doc.font(REGULAR, TEXT_SIZE);
        }
        if (isHeader) doc.rect(MARGIN, y, TABLE_WIDTH, height).fill(COLORS.header);
        doc.fillColor(COLORS.ink);
        let x = MARGIN;
        for (const [column, text] of texts.entries()) {
            // The table of PDFKit is not used: it cuts the accents of the capital letters.
            doc.text(text, x + PADDING, y + PADDING, { width: textWidth(column) });
            x += COLUMNS[column]?.width ?? 0;
        }
        y += height;
        doc.rect(MARGIN, y, TABLE_WIDTH, 0.5).fill(COLORS.line);
    };
    drawRow({ texts: COLUMNS.map(({ header }) => header), isHeader: true });

    // Leaves room for the header of the page.
    const maxHeight = bottom - MARGIN - 40;
    const heightOf = (text: string): number =>
        doc.font(REGULAR, TEXT_SIZE).heightOfString(text, { width: textWidth(PRODUCTS) });
    let resumedAt = performance.now();
    const rest = async (): Promise<void> => {
        if (performance.now() - resumedAt < MAX_WORK_MS) return;
        await setImmediate();
        resumedAt = performance.now();
    };
    for (const order of orders) {
        const [first = '', ...others] = splitProducts({
            products: order.products.map(toPdfText),
            heightOf,
            maxHeight
        });
        drawRow({
            texts: [
                lines([order.reference, order.date, order.site]),
                lines([order.status, order.outcome]),
                lines([order.seller ?? 'Sin asignar']),
                lines([
                    order.customerName,
                    order.companyName,
                    order.customerPhone,
                    order.customerEmail,
                    order.customerLocality
                ]),
                first,
                toPdfText(order.total === '' ? 'Sin precio' : order.total)
            ]
        });
        for (const products of others) {
            await rest();
            drawRow({ texts: [`${order.reference}\n(continúa)`, '', '', '', products, ''] });
        }
        await rest();
    }

    const { start, count } = doc.bufferedPageRange();
    for (let page = start; page < start + count; page += 1) {
        await rest();
        doc.switchToPage(page);
        // Without its margin, writing at the bottom would add a page.
        doc.page.margins.bottom = 0;
        doc.fillColor(COLORS.muted)
            .font(REGULAR, TEXT_SIZE)
            .text(`Página ${page + 1} de ${count}`, MARGIN, doc.page.height - 24, {
                width: doc.page.width - MARGIN * 2,
                align: 'right',
                lineBreak: false
            });
    }
    doc.end();
    return finished;
}
