import { readFile } from 'node:fs/promises';
import { productSchema } from '@repo/schemas';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
    categories,
    finishes,
    lines,
    mediaAssets,
    migrateDatabase,
    newsItems,
    orderItems,
    orders,
    productFinishes,
    productLines,
    productMedia,
    productPublications,
    products,
    productVariants,
    publicationCategories,
    redirects,
    users,
    variantFinishes
} from '../src/index.ts';
import { seedDatabase } from '../src/seed.ts';
import { createTestDatabase, type TestDatabase } from '../src/testing.ts';

let database: TestDatabase;
let counter = 0;
const slug = () => `item-${++counter}`;

/** Runs a query and returns its first row. */
async function one<TRow>(rows: PromiseLike<TRow[]>): Promise<TRow> {
    const [row] = await rows;
    if (row === undefined) throw new Error('No row returned');
    return row;
}

/** Runs a query and returns the PostgreSQL error code, or `null` if it succeeds. */
async function errorCode(query: PromiseLike<unknown>): Promise<unknown> {
    try {
        await query;
        return null;
    } catch (error) {
        const cause = error instanceof Error ? error.cause : undefined;
        return typeof cause === 'object' && cause !== null && 'code' in cause ? cause.code : error;
    }
}
const FOREIGN_KEY = '23503';
const UNIQUE = '23505';
const CHECK = '23514';

const addProduct = () => one(database.db.insert(products).values({ name: 'Producto' }).returning());
const addLine = () =>
    one(database.db.insert(lines).values({ name: 'Línea', slug: slug() }).returning());
const addFinish = (kind: 'structure' | 'fabric') =>
    one(database.db.insert(finishes).values({ kind, name: 'Color', slug: slug() }).returning());
const addVariant = (productId: string) =>
    one(
        database.db
            .insert(productVariants)
            .values({ productId, availability: 'available' })
            .returning()
    );
const addOrder = (idempotencyKey: string = crypto.randomUUID()) =>
    one(
        database.db
            .insert(orders)
            .values({
                reference: `ALU-2027-${String(++counter).padStart(6, '0')}`,
                site: 'design',
                customerName: 'Persona de prueba',
                customerEmail: 'persona@example.com',
                customerPhone: '3446 000000',
                customerLocality: 'Localidad',
                customerType: 'individual',
                idempotencyKey,
                payloadHash: 'hash'
            })
            .returning()
    );

beforeAll(async () => {
    database = await createTestDatabase();
});
afterAll(async () => database.drop());

describe('rows', () => {
    it('applies the migrations again without changes', async () => {
        const { connectionString } = database;

        await expect(migrateDatabase({ connectionString })).resolves.toBeUndefined();
    });

    it('satisfy their schema, with ISO dates in UTC', async () => {
        const row = await addProduct();

        expect(productSchema.parse(row)).toEqual(row);
        expect(row.createdAt).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
    });

    it('update the modification date', async () => {
        const row = await addProduct();
        const past = '2020-01-01T00:00:00.000Z';
        const target = eq(products.id, row.id);
        await database.db.update(products).set({ updatedAt: past }).where(target);

        const updated = await one(
            database.db.update(products).set({ name: 'Otro' }).where(target).returning()
        );

        expect(updated.updatedAt > past).toBe(true);
    });
});

describe('catalog constraints', () => {
    it('allow one publication per site and unique slugs inside a site', async () => {
        const [first, second] = [await addProduct(), await addProduct()];
        const publish = (productId: string, site: 'design' | 'institutional', path: string) =>
            errorCode(
                database.db.insert(productPublications).values({ productId, site, slug: path })
            );

        expect(await publish(first.id, 'design', 'compartido')).toBeNull();
        expect(await publish(first.id, 'institutional', 'compartido')).toBeNull();
        expect(await publish(first.id, 'design', slug())).toBe(UNIQUE);
        expect(await publish(second.id, 'design', 'compartido')).toBe(UNIQUE);
    });

    it('reject a category of another site, as parent and as classification', async () => {
        const design = await one(
            database.db
                .insert(categories)
                .values({ site: 'design', name: 'Categoría', slug: slug() })
                .returning()
        );
        const product = await addProduct();
        const publication = await one(
            database.db
                .insert(productPublications)
                .values({ productId: product.id, site: 'institutional', slug: slug() })
                .returning()
        );
        const classify = (site: 'design' | 'institutional') =>
            errorCode(
                database.db
                    .insert(publicationCategories)
                    .values({ publicationId: publication.id, categoryId: design.id, site })
            );

        expect(
            await errorCode(
                database.db.insert(categories).values({
                    site: 'institutional',
                    parentId: design.id,
                    name: 'Categoría',
                    slug: slug()
                })
            )
        ).toBe(FOREIGN_KEY);
        expect(await classify('institutional')).toBe(FOREIGN_KEY);
        expect(await classify('design')).toBe(FOREIGN_KEY);
    });

    it('reject the line of another product', async () => {
        const [own, other, line] = [await addProduct(), await addProduct(), await addLine()];
        const foreign = await one(
            database.db
                .insert(productLines)
                .values({ productId: other.id, lineId: line.id })
                .returning()
        );

        const code = await errorCode(
            database.db.insert(productVariants).values({
                productId: own.id,
                productLineId: foreign.id,
                availability: 'available'
            })
        );

        expect(code).toBe(FOREIGN_KEY);
    });

    it('reject a price without currency', async () => {
        const product = await addProduct();

        const code = await errorCode(
            database.db
                .insert(productVariants)
                .values({ productId: product.id, availability: 'available', priceAmount: 100 })
        );

        expect(code).toBe(CHECK);
    });

    it('allow one finish of each kind in a variant', async () => {
        const variant = await addVariant((await addProduct()).id);
        const [black, white] = [await addFinish('structure'), await addFinish('structure')];
        const assign = (finishId: string, kind: 'structure' | 'fabric') =>
            errorCode(
                database.db
                    .insert(variantFinishes)
                    .values({ variantId: variant.id, finishId, kind })
            );

        expect(await assign(black.id, 'structure')).toBeNull();
        expect(await assign(white.id, 'structure')).toBe(UNIQUE);
        expect(await assign(white.id, 'fabric')).toBe(FOREIGN_KEY);
    });

    it('delete a product with all its parts and keep shared data', async () => {
        const [product, line] = [await addProduct(), await addLine()];
        const productLine = await one(
            database.db
                .insert(productLines)
                .values({ productId: product.id, lineId: line.id })
                .returning()
        );
        const finish = await addFinish('structure');
        const media = await one(
            database.db
                .insert(mediaAssets)
                .values({ kind: 'image', provider: 'local', storageKey: slug(), originalName: 'a' })
                .returning()
        );
        const own = { productId: product.id, productLineId: productLine.id };
        await database.db.insert(productVariants).values({ ...own, availability: 'available' });
        await database.db.insert(productFinishes).values({ ...own, finishId: finish.id });
        await database.db
            .insert(productMedia)
            .values({ ...own, mediaId: media.id, role: 'gallery' });

        const whileUsed = await errorCode(
            database.db.delete(mediaAssets).where(eq(mediaAssets.id, media.id))
        );
        const purge = await errorCode(
            database.db.delete(products).where(eq(products.id, product.id))
        );

        const remaining = await database.db.select({ id: mediaAssets.id }).from(mediaAssets);
        expect(whileUsed).toBe(FOREIGN_KEY);
        expect(purge).toBeNull();
        expect(remaining).toContainEqual({ id: media.id });
    });
});

describe('content constraints', () => {
    it('require the fields of each kind of news', async () => {
        const values = { site: 'design' as const, title: 'Novedad', slug: 'novedad' };
        const post = {
            ...values,
            kind: 'social_post' as const,
            socialNetwork: 'facebook' as const,
            externalUrl: 'https://example.com/'
        };
        const add = (row: typeof newsItems.$inferInsert) =>
            errorCode(database.db.insert(newsItems).values(row));

        expect(await add({ ...values, kind: 'article' })).toBe(CHECK);
        expect(await add({ ...post, body: 'x' })).toBe(CHECK);
        expect(await add(post)).toBeNull();
    });

    it('give an address to the posts that were saved before they had one', async () => {
        const migration = await readFile(
            new URL('../migrations/0003_news_pages.sql', import.meta.url),
            'utf8'
        );
        const titles = [
            '¡Chau, baño!',
            '¡Chau, baño!',
            '✨🏢',
            '𝐒𝐈𝐋𝐋𝐎𝐍𝐄𝐒',
            'palabra '.repeat(20),
            'Nota'
        ];
        const old = await createTestDatabase();
        try {
            const { db } = old;
            await db.insert(newsItems).values({
                site: 'design',
                kind: 'article',
                title: 'Nota',
                slug: 'nota',
                body: 'Texto'
            });
            await db.execute(
                sql`alter table news_items alter column slug drop not null, drop constraint news_items_fields_by_kind`
            );
            for (const title of titles) {
                await db.execute(sql`insert into news_items (site, kind, title, social_network, external_url)
                    values ('design', 'social_post', ${title}, 'facebook', 'https://example.com/')`);
            }
            await db.execute(
                sql`alter table news_items add constraint news_items_fields_by_kind check (true)`
            );

            for (const statement of migration.split('--> statement-breakpoint')) {
                await db.execute(sql.raw(statement));
            }

            const posts = await db
                .select()
                .from(newsItems)
                .where(eq(newsItems.kind, 'social_post'));
            const slugsOf = (title: string) =>
                posts.filter((post) => post.title === title).map((post) => post.slug);
            expect(slugsOf('¡Chau, baño!').toSorted()).toEqual([
                'chau-bano',
                expect.stringMatching(/^chau-bano-[a-f0-9]{8}$/)
            ]);
            expect(slugsOf('✨🏢')).toEqual([expect.stringMatching(/^publicacion-[a-f0-9]{8}$/)]);
            expect(slugsOf('𝐒𝐈𝐋𝐋𝐎𝐍𝐄𝐒')).toEqual(['sillones']);
            expect(slugsOf('Nota')).toEqual([expect.stringMatching(/^nota-[a-f0-9]{8}$/)]);
            expect(slugsOf('palabra '.repeat(20))[0]).toMatch(/^palabra(-palabra){9}$/);
        } finally {
            await old.drop();
        }
    });

    it.each(['/a', '/a.html/', '/old/'])('reject the redirect target %s', async (toPath) => {
        const code = await errorCode(
            database.db
                .insert(redirects)
                .values({ site: 'design', fromPath: '/old/', toPath, origin: 'manual' })
        );

        expect(code).toBe(CHECK);
    });
});

describe('order constraints', () => {
    it('store an idempotency key only once', async () => {
        const key = crypto.randomUUID();
        await addOrder(key);

        expect(await errorCode(addOrder(key))).toBe(UNIQUE);
    });

    it('require assignee, outcome and date according to the status', async () => {
        const order = await addOrder();
        const user = await one(
            database.db
                .insert(users)
                .values({ name: 'Vendedor', email: `${slug()}@example.com`, role: 'comercial' })
                .returning()
        );
        const change = (values: Partial<typeof orders.$inferInsert>) =>
            errorCode(database.db.update(orders).set(values).where(eq(orders.id, order.id)));
        const closedAt = new Date().toISOString();

        expect(await change({ status: 'in_progress' })).toBe(CHECK);
        expect(await change({ status: 'in_progress', assigneeId: user.id })).toBeNull();
        expect(await change({ status: 'closed' })).toBe(CHECK);
        expect(await change({ status: 'closed', outcome: 'sale', closedAt })).toBeNull();
    });

    it('keep the copy of a product that is deleted', async () => {
        const [product, order] = [await addProduct(), await addOrder()];
        const snapshot = {
            productName: product.name,
            productSlug: 'producto',
            modelCode: null,
            modelName: null,
            variantName: null,
            lineName: null,
            finishes: []
        };
        await database.db.insert(orderItems).values({
            orderId: order.id,
            productId: product.id,
            quantity: 1,
            configuration: {},
            snapshot,
            isSpecial: false
        });

        await database.db.delete(products).where(eq(products.id, product.id));

        const item = await one(
            database.db.select().from(orderItems).where(eq(orderItems.orderId, order.id))
        );
        expect(item).toMatchObject({ productId: null, snapshot });
    });
});

describe('fictional data', () => {
    it('loads once and only in an empty catalog', async () => {
        const empty = await createTestDatabase();
        try {
            expect(await seedDatabase({ db: empty.db })).toEqual({ created: true });
            expect(await seedDatabase({ db: empty.db })).toEqual({ created: false });

            const [count] = await empty.db.execute<{ total: number }>(
                sql`select count(*)::int as total from products where name like '%ejemplo%'`
            );
            expect(count?.total).toBe(2);
        } finally {
            await empty.drop();
        }
    });
});
