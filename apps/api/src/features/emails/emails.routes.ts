import { type Database, emailOutbox } from '@repo/db';
import {
    type EmailOutboxResponse,
    emailOutboxIdParamsSchema,
    emailOutboxListQuerySchema,
    emailOutboxListResponseSchema,
    emailOutboxResponseSchema
} from '@repo/schemas';
import { and, count, desc, eq } from 'drizzle-orm';
import { recordAudit } from '../../core/audit.ts';
import type { AppServices } from '../../core/context.ts';
import { registerEdit } from '../../core/edit-routes.ts';
import { ApiError } from '../../core/errors.ts';
import { firstOr404, pageWindow } from '../../core/query.ts';
import { adminRoute, createRouter } from '../../core/router.ts';

const tag = 'Correos';

const toEmail = ({
    payload: _payload,
    dedupeKey: _key,
    ...email
}: typeof emailOutbox.$inferSelect): EmailOutboxResponse => email;

/** Puts a failed email back in the queue. */
async function retryEmail({
    db,
    actorId,
    id
}: {
    readonly db: Database;
    readonly actorId: string;
    readonly id: string;
}): Promise<EmailOutboxResponse> {
    return db.transaction(async (tx) => {
        const email = firstOr404(
            await tx.select().from(emailOutbox).where(eq(emailOutbox.id, id)).for('update')
        );
        if (email.status !== 'failed') {
            throw new ApiError({ code: 'conflict', message: 'Only a failed email can be retried' });
        }
        const [updated] = await tx
            .update(emailOutbox)
            .set({ status: 'pending', attempts: 0, nextAttemptAt: new Date().toISOString() })
            .where(eq(emailOutbox.id, id))
            .returning();
        await recordAudit({ db: tx, actorId, action: 'retry', entity: 'email', entityId: id });
        return toEmail(updated ?? email);
    });
}

/** Panel routes of the pending emails. */
export function createEmailRoutes({ services: { db } }: { readonly services: AppServices }) {
    const router = createRouter();
    router.openapi(
        adminRoute({
            method: 'get',
            path: '/admin/email-outbox',
            tag,
            permission: 'emails:manage',
            summary: 'Correos pendientes, enviados y fallidos',
            request: { query: emailOutboxListQuerySchema },
            response: emailOutboxListResponseSchema
        }),
        async (c) => {
            const query = c.req.valid('query');
            const { kind, status, page, pageSize } = query;
            const where = and(
                kind && eq(emailOutbox.kind, kind),
                status && eq(emailOutbox.status, status)
            );
            const { limit, offset } = pageWindow(query);
            const [rows, [total]] = await Promise.all([
                db
                    .select()
                    .from(emailOutbox)
                    .where(where)
                    .orderBy(desc(emailOutbox.createdAt), desc(emailOutbox.id))
                    .limit(limit)
                    .offset(offset),
                db.select({ value: count() }).from(emailOutbox).where(where)
            ]);
            const items = rows.map(toEmail);
            return c.json({ items, total: total?.value ?? 0, page, pageSize }, 200);
        }
    );
    registerEdit({
        router,
        method: 'post',
        path: '/admin/email-outbox/{id}/retry',
        tag,
        permission: 'emails:manage',
        summary: 'Volver a intentar un correo fallido',
        params: emailOutboxIdParamsSchema,
        response: emailOutboxResponseSchema,
        run: ({ actorId, params }) => retryEmail({ db, actorId, ...params })
    });
    return router;
}
