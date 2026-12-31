import type { Database } from './client.ts';
import {
    branches,
    categories,
    faqs,
    finishes,
    lines,
    productFinishes,
    productLines,
    productModels,
    productPublications,
    products,
    productVariants,
    projects,
    publicationCategories,
    siteContents,
    variantFinishes
} from './schema/index.ts';

const status = 'published' as const;

/** Runs an insert and returns its only row. */
async function one<TRow>(insert: PromiseLike<TRow[]>): Promise<TRow> {
    const [row] = await insert;
    if (row === undefined) throw new Error('The insert returned no rows');
    return row;
}

/**
 * Loads a small fictional catalog for local development. Every name says so, prices are
 * invented and nothing comes from the client. It does nothing if there are products.
 */
export async function seedDatabase({
    db
}: {
    readonly db: Database;
}): Promise<{ readonly created: boolean }> {
    const existing = await db.select({ id: products.id }).from(products).limit(1);
    if (existing.length > 0) return { created: false };

    await db.transaction(async (tx) => {
        await seedCatalog({ db: tx });
        await seedContent({ db: tx });
    });
    return { created: true };
}

/** One window with measures and one armchair with a price. */
async function seedCatalog({ db }: { readonly db: Database }): Promise<void> {
    const publishedAt = new Date().toISOString();
    const description = 'Producto ficticio para desarrollo.';
    const addCategory = (values: Omit<typeof categories.$inferInsert, 'status'>) =>
        one(
            db
                .insert(categories)
                .values({ ...values, status })
                .returning()
        );
    const addFinish = (values: Omit<typeof finishes.$inferInsert, 'status'>) =>
        one(
            db
                .insert(finishes)
                .values({ ...values, status })
                .returning()
        );
    const publish = (
        values: Pick<typeof productPublications.$inferInsert, 'productId' | 'site' | 'slug'>
    ) =>
        one(
            db
                .insert(productPublications)
                .values({ ...values, status, publishedAt, isFeatured: true })
                .returning()
        );

    const openings = await addCategory({
        site: 'institutional',
        name: 'Aberturas de ejemplo',
        slug: 'aberturas-ejemplo',
        isFeatured: true
    });
    const windows = await addCategory({
        site: 'institutional',
        parentId: openings.id,
        name: 'Ventanas de ejemplo',
        slug: 'ventanas-ejemplo'
    });
    const armchairs = await addCategory({
        site: 'design',
        name: 'Sillones de ejemplo',
        slug: 'sillones-ejemplo',
        isFeatured: true
    });
    const structure = await addFinish({
        kind: 'structure',
        name: 'Negro de ejemplo',
        slug: 'negro-ejemplo',
        colorHex: '#222222'
    });
    const fabric = await addFinish({
        kind: 'fabric',
        name: 'Tela de ejemplo',
        slug: 'tela-ejemplo'
    });
    const line = await one(
        db
            .insert(lines)
            .values({ name: 'Línea de ejemplo', slug: 'linea-ejemplo', tier: 'medium', status })
            .returning()
    );

    const window = await one(
        db
            .insert(products)
            .values({ name: 'Ventana de ejemplo', description, requiresMeasures: true })
            .returning()
    );
    const windowPublication = await publish({
        productId: window.id,
        site: 'institutional',
        slug: 'ventana-ejemplo'
    });
    await db.insert(productLines).values({ productId: window.id, lineId: line.id });
    await db.insert(productModels).values({
        productId: window.id,
        code: 'EJ-1',
        name: 'Modelo de ejemplo',
        measures: [{ kind: 'range', label: 'Ancho', min: 600, max: 2000, unit: 'mm' }]
    });

    const armchair = await one(
        db
            .insert(products)
            .values({ name: 'Sillón de ejemplo', description, showsPrice: true })
            .returning()
    );
    const armchairPublication = await publish({
        productId: armchair.id,
        site: 'design',
        slug: 'sillon-ejemplo'
    });
    const variant = await one(
        db
            .insert(productVariants)
            .values({
                productId: armchair.id,
                name: 'Combinación de ejemplo',
                availability: 'available',
                priceAmount: 12_345_600,
                currency: 'ARS'
            })
            .returning()
    );
    await db.insert(variantFinishes).values([
        { variantId: variant.id, finishId: structure.id, kind: 'structure' },
        { variantId: variant.id, finishId: fabric.id, kind: 'fabric' }
    ]);

    await db.insert(publicationCategories).values([
        { publicationId: windowPublication.id, categoryId: windows.id, site: 'institutional' },
        { publicationId: armchairPublication.id, categoryId: armchairs.id, site: 'design' }
    ]);
    await db.insert(productFinishes).values([
        { productId: window.id, finishId: structure.id },
        { productId: armchair.id, finishId: structure.id },
        { productId: armchair.id, finishId: fabric.id }
    ]);
}

/** One row of the content sections used by the home page. */
async function seedContent({ db }: { readonly db: Database }): Promise<void> {
    await db.insert(projects).values({
        site: 'institutional',
        title: 'Obra de ejemplo',
        slug: 'obra-ejemplo',
        isFeatured: true,
        status,
        publishedAt: new Date().toISOString()
    });
    await db.insert(branches).values({
        kind: 'showroom',
        name: 'Sucursal de ejemplo',
        slug: 'sucursal-ejemplo',
        locality: 'Localidad de ejemplo',
        province: 'Entre Ríos',
        status
    });
    await db.insert(faqs).values({
        site: 'institutional',
        question: '¿Es una pregunta de ejemplo?',
        answer: 'Sí, es contenido ficticio para desarrollo.',
        status
    });
    await db.insert(siteContents).values({
        site: 'institutional',
        key: 'hero',
        data: {
            title: 'Portada de ejemplo',
            subtitle: null,
            imageMediaId: null,
            videoMediaId: null,
            primaryLink: null,
            secondaryLink: null
        }
    });
}
