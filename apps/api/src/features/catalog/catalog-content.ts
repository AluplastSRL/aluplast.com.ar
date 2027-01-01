import { categories, type Database, finishes, lines } from '@repo/db';
import type {
    Category,
    CategoryListQuery,
    Finish,
    FinishListQuery,
    Line,
    LineListQuery
} from '@repo/schemas';
import { and, arrayContains, asc, eq, isNull, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { createContentService } from '../../core/content-service.ts';
import { invalidField } from '../../core/errors.ts';
import { assertUsableMedia } from '../media/media.service.ts';

type Values = Readonly<Record<string, unknown>>;

const image = async ({
    db,
    values,
    field
}: {
    readonly db: Database;
    readonly values: Values;
    readonly field: string;
}): Promise<void> => {
    const id = values[field] as string | null | undefined;
    await assertUsableMedia({ db, ids: [id], kinds: ['image'], path: field });
};

/** The tree has two levels: a parent has no parent and a child has no children. */
async function assertCategoryParent({
    db,
    values,
    before
}: {
    readonly db: Database;
    readonly values: Values;
    readonly before: Category | null;
}): Promise<void> {
    const parentId = values.parentId as string | null | undefined;
    if (typeof parentId !== 'string') return;
    const site = before?.site ?? (values.site as Category['site']);
    const [parent] = await db
        .select()
        .from(categories)
        .where(and(eq(categories.id, parentId), isNull(categories.deletedAt)))
        .for('share');
    const children =
        before === null
            ? []
            : await db
                  .select({ id: categories.id })
                  .from(categories)
                  .where(eq(categories.parentId, before.id))
                  .limit(1);
    const isValid =
        parent !== undefined &&
        parent.id !== before?.id &&
        parent.site === site &&
        parent.parentId === null &&
        children.length === 0;
    if (!isValid) {
        throw invalidField({
            path: 'parentId',
            message: 'Must be a first level category of the same site, for a childless category'
        });
    }
}

const first = alias(categories, 'first');

/** Value of the first level category to which a row belongs, which can be itself. */
const ofFirstLevel = (column: 'position' | 'name' | 'id') =>
    sql`(select ${first[column]} from ${categories} as "first" where ${first.id} = coalesce(${categories.parentId}, ${categories.id}))`;

export const categoryService = createContentService<Category, CategoryListQuery>({
    table: categories,
    entity: 'category',
    pageKind: 'category',
    searchColumns: [categories.name, categories.slug],
    // Each first level category is followed by its children.
    orderBy: [
        asc(categories.site),
        ofFirstLevel('position'),
        ofFirstLevel('name'),
        ofFirstLevel('id'),
        sql`${categories.parentId} is not null`,
        asc(categories.position),
        asc(categories.name)
    ],
    filters: ({ site, parentId, status }) => [
        site && eq(categories.site, site),
        parentId ? eq(categories.parentId, parentId) : undefined,
        status && eq(categories.status, status)
    ],
    validate: async ({ db, values, before }) => {
        await assertCategoryParent({ db, values, before });
        await image({ db, values, field: 'coverMediaId' });
    }
});

export const lineService = createContentService<Line, LineListQuery>({
    table: lines,
    entity: 'line',
    searchColumns: [lines.name, lines.slug],
    orderBy: [asc(lines.position), asc(lines.name)],
    filters: ({ status, site }) => [
        status && eq(lines.status, status),
        site && arrayContains(lines.sites, [site])
    ],
    validate: async ({ db, values }) => image({ db, values, field: 'coverMediaId' })
});

export const finishService = createContentService<Finish, FinishListQuery>({
    table: finishes,
    entity: 'finish',
    searchColumns: [finishes.name, finishes.slug, finishes.series],
    orderBy: [asc(finishes.kind), asc(finishes.position), asc(finishes.name)],
    filters: ({ status, kind, site }) => [
        site && arrayContains(finishes.sites, [site]),
        status && eq(finishes.status, status),
        kind && eq(finishes.kind, kind)
    ],
    validate: async ({ db, values }) => image({ db, values, field: 'swatchMediaId' })
});
