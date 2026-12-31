import {
    type Database,
    finishes,
    lines,
    productFinishes,
    productLines,
    productModels,
    productPublications,
    products,
    productVariants,
    variantFinishes
} from '@repo/db';
import type { OrderItem, OrderItemInsert, Site } from '@repo/schemas';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { invalidField } from '../../core/errors.ts';
import { isProductVisible, isVariantVisible } from '../products/product-cards.ts';

export type PreparedItem = Omit<OrderItem, 'id' | 'orderId'>;

const isOffered = {
    line: and(eq(lines.status, 'published'), isNull(lines.deletedAt)),
    finish: and(eq(finishes.status, 'published'), isNull(finishes.deletedAt))
};

/** Loads what the requested products offer today, in as few queries as possible. */
async function loadOffer({
    db,
    site,
    productIds
}: {
    readonly db: Database;
    readonly site: Site;
    readonly productIds: readonly string[];
}) {
    const ids = [...productIds];
    const [catalog, models, variants, offeredLines, offeredFinishes, finishesOfVariants] =
        await Promise.all([
            db
                .select({
                    id: products.id,
                    name: products.name,
                    showsPrice: products.showsPrice,
                    slug: productPublications.slug
                })
                .from(products)
                .innerJoin(productPublications, eq(productPublications.productId, products.id))
                .where(and(inArray(products.id, ids), isProductVisible({ site }))),
            db.select().from(productModels).where(inArray(productModels.productId, ids)),
            db
                .select()
                .from(productVariants)
                .where(and(inArray(productVariants.productId, ids), isVariantVisible)),
            db
                .select({
                    productLineId: productLines.id,
                    productId: productLines.productId,
                    id: lines.id,
                    name: lines.name
                })
                .from(productLines)
                .innerJoin(lines, eq(lines.id, productLines.lineId))
                .where(and(inArray(productLines.productId, ids), isOffered.line)),
            db
                .select({
                    productId: productFinishes.productId,
                    productLineId: productFinishes.productLineId,
                    id: finishes.id,
                    kind: finishes.kind,
                    name: finishes.name
                })
                .from(productFinishes)
                .innerJoin(finishes, eq(finishes.id, productFinishes.finishId))
                .where(and(inArray(productFinishes.productId, ids), isOffered.finish)),
            db
                .select({
                    variantId: variantFinishes.variantId,
                    id: finishes.id,
                    kind: finishes.kind,
                    name: finishes.name
                })
                .from(variantFinishes)
                .innerJoin(finishes, eq(finishes.id, variantFinishes.finishId))
                .innerJoin(productVariants, eq(productVariants.id, variantFinishes.variantId))
                .where(inArray(productVariants.productId, ids))
                .orderBy(asc(variantFinishes.kind))
        ]);
    return { catalog, models, variants, offeredLines, offeredFinishes, finishesOfVariants };
}

type Offer = Awaited<ReturnType<typeof loadOffer>>;

/** Checks one item against the offer and completes it with its copy and its price. */
function prepareItem({
    offer,
    item,
    position
}: {
    readonly offer: Offer;
    readonly item: OrderItemInsert;
    readonly position: number;
}): PreparedItem {
    const reject = (field: string, message: string) =>
        invalidField({ path: `items.${position}.${field}`, message });
    const { productId, configuration = {} } = item;
    const isOwn = (row: { readonly productId: string }) => row.productId === productId;

    const product = offer.catalog.find((row) => row.id === productId);
    if (product === undefined) throw reject('productId', 'Is not available in this site');

    const model = item.modelId
        ? offer.models.find((row) => isOwn(row) && row.id === item.modelId)
        : undefined;
    if (item.modelId && model === undefined) throw reject('modelId', 'Is not of this product');

    const variant = item.variantId
        ? offer.variants.find((row) => isOwn(row) && row.id === item.variantId)
        : undefined;
    if (item.variantId && (variant === undefined || variant.availability === 'unavailable')) {
        throw reject('variantId', 'Is not available');
    }

    const productLines = offer.offeredLines.filter(isOwn);
    const line =
        variant === undefined
            ? productLines.find((row) => row.id === configuration.lineId)
            : productLines.find((row) => row.productLineId === variant.productLineId);
    if (configuration.lineId && line?.id !== configuration.lineId) {
        throw reject('configuration.lineId', 'Is not offered');
    }

    // A finish can be offered in every line or only in the chosen one. The ones of the
    // variant are fixed; the customer chooses the kinds that it leaves open.
    const fixed = offer.finishesOfVariants.filter((row) => row.variantId === variant?.id);
    const open = offer.offeredFinishes.filter(
        (row) =>
            isOwn(row) &&
            (row.productLineId === null || row.productLineId === line?.productLineId) &&
            !fixed.some((finish) => finish.kind === row.kind)
    );
    const available = [...fixed, ...open];
    const wanted = configuration.finishIds ?? [];
    if (wanted.some((id) => !available.some((row) => row.id === id))) {
        throw reject('configuration.finishIds', 'Are not offered');
    }
    const kinds = available.filter((row) => wanted.includes(row.id));
    const isRepeated = kinds.some((row) =>
        kinds.some((next) => next.id !== row.id && next.kind === row.kind)
    );
    if (isRepeated) throw reject('configuration.finishIds', 'At most one of each kind');
    // A finish that defines another variant can change the price: it has to be consulted.
    const isOther = wanted.some(
        (id) =>
            variant !== undefined &&
            !fixed.some((row) => row.id === id) &&
            offer.finishesOfVariants.some((row) => row.id === id)
    );
    const chosen = [
        ...fixed,
        ...wanted.flatMap((id) => open.filter((row) => row.id === id).slice(0, 1))
    ];

    const hasVariants = offer.variants.some(isOwn);
    const hasChoice = line !== undefined || wanted.length > 0;
    const isPriced =
        !isOther && product.showsPrice && variant !== undefined && variant.priceAmount !== null;
    return {
        productId,
        modelId: model?.id ?? null,
        variantId: variant?.id ?? null,
        quantity: item.quantity,
        configuration,
        snapshot: {
            productName: product.name,
            productSlug: product.slug,
            modelCode: model?.code ?? null,
            modelName: model?.name ?? null,
            variantName: variant?.name ?? null,
            lineName: line?.name ?? null,
            finishes: chosen.map(({ kind, name }) => ({ kind, name }))
        },
        isSpecial: isOther || (variant === undefined && hasVariants && hasChoice),
        unitPriceAmount: isPriced ? variant.priceAmount : null,
        currency: isPriced ? variant.currency : null,
        notes: item.notes ?? null,
        position
    };
}

/** Validates the items against the catalog and calculates their reference prices. */
export async function prepareItems({
    db,
    site,
    items
}: {
    readonly db: Database;
    readonly site: Site;
    readonly items: readonly OrderItemInsert[];
}): Promise<PreparedItem[]> {
    const productIds = [...new Set(items.map((item) => item.productId))];
    const offer = await loadOffer({ db, site, productIds });
    return items.map((item, position) => prepareItem({ offer, item, position }));
}
