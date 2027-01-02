import {
    attributeDefinitions,
    type auditEvents,
    branches,
    categories,
    type Database,
    emailOutbox,
    faqs,
    finishes,
    inquiries,
    lines,
    mediaAssets,
    newsItems,
    orders,
    partners,
    productPublications,
    products,
    projects,
    redirects,
    reviews,
    services,
    siteContents,
    users
} from '@repo/db';
import { type AuditEntity, type AuditSubject, type Site, siteSchema } from '@repo/schemas';
import { eq, inArray } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';

type AuditRow = typeof auditEvents.$inferSelect;

interface Source {
    readonly table: PgTable;
    readonly id: PgColumn;
    /** `null` when the name would be personal data of a customer. */
    readonly name: PgColumn | null;
    readonly site?: PgColumn;
}

/** Where the name of each kind of entity is. Publications are read with their product. */
const SOURCES: Readonly<Record<Exclude<AuditEntity, 'product_publication'>, Source>> = {
    product: { table: products, id: products.id, name: products.name },
    category: {
        table: categories,
        id: categories.id,
        name: categories.name,
        site: categories.site
    },
    line: { table: lines, id: lines.id, name: lines.name },
    finish: { table: finishes, id: finishes.id, name: finishes.name },
    attribute: {
        table: attributeDefinitions,
        id: attributeDefinitions.id,
        name: attributeDefinitions.name
    },
    media: { table: mediaAssets, id: mediaAssets.id, name: mediaAssets.originalName },
    project: { table: projects, id: projects.id, name: projects.title, site: projects.site },
    news_item: { table: newsItems, id: newsItems.id, name: newsItems.title, site: newsItems.site },
    service: { table: services, id: services.id, name: services.name, site: services.site },
    branch: { table: branches, id: branches.id, name: branches.name },
    partner: { table: partners, id: partners.id, name: partners.name },
    faq: { table: faqs, id: faqs.id, name: faqs.question, site: faqs.site },
    review: { table: reviews, id: reviews.id, name: null },
    site_content: {
        table: siteContents,
        id: siteContents.id,
        name: siteContents.key,
        site: siteContents.site
    },
    redirect: {
        table: redirects,
        id: redirects.id,
        name: redirects.fromPath,
        site: redirects.site
    },
    order: { table: orders, id: orders.id, name: orders.reference },
    inquiry: { table: inquiries, id: inquiries.id, name: null, site: inquiries.site },
    user: { table: users, id: users.id, name: users.name },
    email: { table: emailOutbox, id: emailOutbox.id, name: emailOutbox.kind }
};

async function readSubjects({
    db,
    entity,
    ids
}: {
    readonly db: Database;
    readonly entity: AuditEntity;
    readonly ids: readonly string[];
}): Promise<readonly (readonly [string, AuditSubject])[]> {
    if (entity === 'product_publication') {
        const rows = await db
            .select({
                key: productPublications.id,
                id: products.id,
                name: products.name,
                site: productPublications.site
            })
            .from(productPublications)
            .innerJoin(products, eq(products.id, productPublications.productId))
            .where(inArray(productPublications.id, [...ids]));
        return rows.map(({ key, ...subject }) => [key, subject]);
    }
    const { table, id, name, site } = SOURCES[entity];
    const rows = await db
        .select({ id, name: name ?? id, site: site ?? id })
        .from(table)
        .where(inArray(id, [...ids]));
    return rows.map((row) => [
        String(row.id),
        {
            id: String(row.id),
            name: name === null || row.name === null ? null : String(row.name),
            site: site === undefined ? null : (row.site as Site)
        }
    ]);
}

/** Name that an event kept, because what it names does not exist anymore. */
function keptSubject({ changes }: AuditRow): AuditSubject | null {
    const name = (changes?.name ?? changes?.fromPath)?.from;
    const site = siteSchema.safeParse(changes?.site?.from).data ?? null;
    return typeof name === 'string' ? { id: null, name, site } : null;
}

/** Finds what each event is about, as it is called today. */
export async function findSubjects({
    db,
    events
}: {
    readonly db: Database;
    readonly events: readonly AuditRow[];
}): Promise<(event: AuditRow) => AuditSubject | null> {
    const idsOf = new Map<AuditEntity, Set<string>>();
    for (const { entity, entityId } of events) {
        if (entityId === null) continue;
        idsOf.set(entity, (idsOf.get(entity) ?? new Set()).add(entityId));
    }
    const found = await Promise.all(
        [...idsOf].map(async ([entity, ids]) => {
            const subjects = await readSubjects({ db, entity, ids: [...ids] });
            return subjects.map(([id, subject]) => [`${entity}:${id}`, subject] as const);
        })
    );
    const subjects = new Map(found.flat());
    return (event) => subjects.get(`${event.entity}:${event.entityId}`) ?? keptSubject(event);
}
