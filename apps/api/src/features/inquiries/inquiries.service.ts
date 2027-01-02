import { createHash } from 'node:crypto';
import { type Database, emailOutbox, inquiries, users } from '@repo/db';
import type {
    InquiryAdminResponse,
    InquiryInsert,
    InquiryInsertResponse,
    InquiryListQuery,
    InquiryStatus
} from '@repo/schemas';
import { and, count, desc, eq, type SQL } from 'drizzle-orm';
import { recordAudit } from '../../core/audit.ts';
import type { AppServices } from '../../core/context.ts';
import { ApiError } from '../../core/errors.ts';
import { containsText, firstOr404, pageWindow } from '../../core/query.ts';
import { stableJson } from '../../core/stable-json.ts';

/** Identifies the content of an inquiry, whatever the order of its fields. */
function hashInquiry({ input }: { readonly input: InquiryInsert }): string {
    const { idempotencyKey: _key, website: _website, ...content } = input;
    return createHash('sha256').update(stableJson(content)).digest('hex');
}

/** Saves an inquiry with its pending notices. Repeating the key answers the same receipt. */
export async function receiveInquiry({
    services: { db, config, logger },
    input
}: {
    readonly services: Pick<AppServices, 'db' | 'config' | 'logger'>;
    readonly input: InquiryInsert;
}): Promise<InquiryInsertResponse> {
    if (input.website) {
        // An automated sender receives a normal answer, so it does not try another way.
        logger.warn({ message: 'Inquiry discarded by the hidden field' });
        return { receivedAt: new Date().toISOString() };
    }
    const { site, name, email, phone = null, message, idempotencyKey } = input;
    const payloadHash = hashInquiry({ input });
    return db.transaction(async (tx) => {
        const [created] = await tx
            .insert(inquiries)
            .values({ site, name, email, phone, message, idempotencyKey, payloadHash })
            .onConflictDoNothing({ target: inquiries.idempotencyKey })
            .returning();
        if (created === undefined) {
            const saved = firstOr404(
                await tx
                    .select()
                    .from(inquiries)
                    .where(eq(inquiries.idempotencyKey, idempotencyKey))
            );
            if (saved.payloadHash === payloadHash) return { receivedAt: saved.createdAt };
            throw new ApiError({
                code: 'conflict',
                message: 'The idempotency key was used with another content'
            });
        }
        const recipients = [...new Set(config.orderRecipients)];
        if (recipients.length > 0) {
            await tx.insert(emailOutbox).values(
                recipients.map((recipient) => ({
                    kind: 'inquiry_notification' as const,
                    recipient,
                    payload: { inquiryId: created.id },
                    dedupeKey: `inquiry_notification:${created.id}:${recipient}`
                }))
            );
        }
        return { receivedAt: created.createdAt };
    });
}

/** Reads inquiries, most recent first, without the data that only the server uses. */
async function readInquiries({
    db,
    where,
    limit,
    offset = 0
}: {
    readonly db: Database;
    readonly where: SQL | undefined;
    readonly limit: number;
    readonly offset?: number;
}): Promise<InquiryAdminResponse[]> {
    const rows = await db
        .select({ inquiry: inquiries, answeredBy: { id: users.id, name: users.name } })
        .from(inquiries)
        .leftJoin(users, eq(users.id, inquiries.answeredById))
        .where(where)
        .orderBy(desc(inquiries.createdAt), desc(inquiries.id))
        .limit(limit)
        .offset(offset);
    return rows.map(
        ({ inquiry: { idempotencyKey: _key, payloadHash: _hash, ...inquiry }, answeredBy }) => ({
            ...inquiry,
            answeredBy
        })
    );
}

/** Page of inquiries that match the filters. */
export async function listInquiries({
    db,
    query
}: {
    readonly db: Database;
    readonly query: InquiryListQuery;
}) {
    const { q, site, status, page, pageSize } = query;
    const where = and(
        containsText({
            columns: [inquiries.name, inquiries.email, inquiries.phone, inquiries.message],
            text: q
        }),
        site && eq(inquiries.site, site),
        status && eq(inquiries.status, status)
    );
    const [items, [total]] = await Promise.all([
        readInquiries({ db, where, ...pageWindow(query) }),
        db.select({ value: count() }).from(inquiries).where(where)
    ]);
    return { items, total: total?.value ?? 0, page, pageSize };
}

/** One inquiry, or 404. */
export const getInquiry = async ({
    db,
    id
}: {
    readonly db: Database;
    readonly id: string;
}): Promise<InquiryAdminResponse> =>
    firstOr404(await readInquiries({ db, where: eq(inquiries.id, id), limit: 1 }));

/** Marks an inquiry as answered or as new again. If somebody did it before, answers 409. */
export async function changeInquiryStatus({
    db,
    actorId,
    id,
    status
}: {
    readonly db: Database;
    readonly actorId: string;
    readonly id: string;
    readonly status: InquiryStatus;
}): Promise<InquiryAdminResponse> {
    await db.transaction(async (tx) => {
        const inquiry = firstOr404(
            await tx.select().from(inquiries).where(eq(inquiries.id, id)).for('update')
        );
        if (inquiry.status === status) {
            throw new ApiError({ code: 'conflict', message: `The inquiry is already ${status}` });
        }
        const now = new Date().toISOString();
        const isAnswered = status === 'answered';
        await tx
            .update(inquiries)
            .set({
                status,
                answeredById: isAnswered ? actorId : null,
                answeredAt: isAnswered ? now : null,
                updatedAt: now
            })
            .where(eq(inquiries.id, id));
        await recordAudit({
            db: tx,
            actorId,
            action: 'update',
            entity: 'inquiry',
            entityId: id,
            changes: { status: { from: inquiry.status, to: status } }
        });
    });
    return getInquiry({ db, id });
}
