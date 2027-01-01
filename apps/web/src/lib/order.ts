import type { OrderInsert, OrderItemInsert } from '@repo/schemas';

/** Product that a visitor wants to ask for, kept in the browser until the order is sent. */
export interface OrderLine {
    readonly product: {
        readonly id: string;
        readonly slug: string;
        readonly name: string;
        readonly image: string | null;
    };
    readonly quantity: number;
    readonly modelId: string | null;
    readonly variantId: string | null;
    readonly lineId: string | null;
    readonly finishIds: readonly string[];
    readonly widthMm: number | null;
    readonly heightMm: number | null;
    /** What was chosen, as it is read: the ids above mean nothing to a person. */
    readonly summary: readonly string[];
}

export const MAX_LINES = 50;
export const MAX_QUANTITY = 9999;
const MAX_MILLIMETRES = 100_000;

const isText = (value: unknown): value is string => typeof value === 'string';
const isTextOrNull = (value: unknown): value is string | null => value === null || isText(value);
const isTextList = (value: unknown): value is string[] =>
    Array.isArray(value) && value.every(isText);
const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null;

function isWhole({ value, max }: { readonly value: unknown; readonly max: number }): boolean {
    return Number.isInteger(value) && Number(value) >= 1 && Number(value) <= max;
}

function isOrderLine(value: unknown): value is OrderLine {
    if (!isRecord(value) || !isRecord(value.product)) return false;
    const { product } = value;
    const isMeasure = (measure: unknown) =>
        measure === null || isWhole({ value: measure, max: MAX_MILLIMETRES });
    return (
        [product.id, product.slug, product.name].every(isText) &&
        [product.image, value.modelId, value.variantId, value.lineId].every(isTextOrNull) &&
        [value.finishIds, value.summary].every(isTextList) &&
        [value.widthMm, value.heightMm].every(isMeasure) &&
        isWhole({ value: value.quantity, max: MAX_QUANTITY })
    );
}

/** Reads what the browser kept. What an older version of the site saved in another way is lost. */
export function parseOrder({ saved }: { readonly saved: string | null }): OrderLine[] {
    try {
        const value: unknown = JSON.parse(saved ?? '[]');
        return Array.isArray(value) ? value.filter(isOrderLine).slice(0, MAX_LINES) : [];
    } catch {
        return [];
    }
}

/** Whether two lines ask for the same thing, whatever their quantity. */
function isSame(one: OrderLine, other: OrderLine): boolean {
    const essence = ({ product, quantity: _, summary: __, finishIds, ...rest }: OrderLine) =>
        JSON.stringify([product.id, [...finishIds].sort(), Object.entries(rest).sort()]);
    return essence(one) === essence(other);
}

/** Adds a product or, if it is already there with the same choices, its quantity. */
export function addLine({
    lines,
    line
}: {
    readonly lines: readonly OrderLine[];
    readonly line: OrderLine;
}): readonly OrderLine[] {
    if (!lines.some((other) => isSame(other, line))) return [...lines, line];
    return lines.map((other) =>
        isSame(other, line)
            ? { ...line, quantity: Math.min(other.quantity + line.quantity, MAX_QUANTITY) }
            : other
    );
}

/** What is left after sending: what was added meanwhile is not lost. */
export function removeSent({
    lines,
    sent
}: {
    readonly lines: readonly OrderLine[];
    readonly sent: readonly OrderLine[];
}): readonly OrderLine[] {
    return lines.flatMap((line) => {
        const quantity =
            line.quantity - countUnits({ lines: sent.filter((other) => isSame(other, line)) });
        return quantity > 0 ? [{ ...line, quantity }] : [];
    });
}

/** Units of the whole order. */
export const countUnits = ({ lines }: { readonly lines: readonly OrderLine[] }): number =>
    lines.reduce((total, { quantity }) => total + quantity, 0);

/** Millimetres of a measure written in centimetres, or `null` if it is empty or impossible. */
export function toMillimetres({ centimetres }: { readonly centimetres: string }): number | null {
    const value = Math.round(Number(centimetres.trim().replace(',', '.')) * 10);
    return isWhole({ value, max: MAX_MILLIMETRES }) ? value : null;
}

/** Products in the way that the API expects them. */
export function toOrderItems({
    lines
}: {
    readonly lines: readonly OrderLine[];
}): OrderItemInsert[] {
    return lines.map((line) => ({
        productId: line.product.id,
        modelId: line.modelId,
        variantId: line.variantId,
        quantity: line.quantity,
        configuration: {
            lineId: line.lineId,
            finishIds: [...line.finishIds],
            widthMm: line.widthMm,
            heightMm: line.heightMm
        }
    }));
}

/** Customer of an order, from the fields of its form. */
export function toCustomer({ fields }: { readonly fields: FormData }): OrderInsert['customer'] {
    const read = (name: string) => String(fields.get(name) ?? '').trim();
    const companyName = read('companyName');
    return {
        name: read('name'),
        email: read('email'),
        phone: read('phone'),
        locality: read('locality'),
        type: companyName === '' ? 'individual' : 'company',
        companyName: companyName === '' ? null : companyName
    };
}

/** What went wrong when sending, in words, and where: a field or a product of the order. */
export interface OrderProblem {
    readonly message: string;
    readonly field: string | null;
    readonly line: number | null;
}

/** Explains an answer of the API that is not a receipt. Without one, the status is `null`. */
export function explainProblem({
    status,
    body
}: {
    readonly status: number | null;
    readonly body: unknown;
}): OrderProblem {
    const general = (message: string) => ({ message, field: null, line: null });
    if (status === 429) {
        return general('Ya se enviaron varios pedidos desde su conexión. Espere unos minutos.');
    }
    if (status === 400) {
        const error = isRecord(body) && isRecord(body.error) ? body.error : {};
        const [first]: unknown[] = Array.isArray(error.fields) ? error.fields : [];
        const path = isRecord(first) && isText(first.path) ? first.path : '';
        const line = /^items\.(\d+)/.exec(path)?.[1];
        if (line !== undefined) {
            return {
                message: 'Este producto cambió o ya no se ofrece así. Quítelo y vuelva a elegirlo.',
                field: null,
                line: Number(line)
            };
        }
        const field = /^(?:customer\.)?(\w+)$/.exec(path)?.[1] ?? null;
        return { message: 'Revise este dato.', field, line: null };
    }
    return general('No pudimos enviar su pedido. No perdió nada: intente de nuevo en un momento.');
}
