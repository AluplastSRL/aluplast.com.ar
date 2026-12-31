import { auditEvents, users } from '@repo/db';
import { auditListQuerySchema, auditListResponseSchema } from '@repo/schemas';
import { and, count, desc, eq } from 'drizzle-orm';
import type { AppServices } from '../../core/context.ts';
import { pageWindow } from '../../core/query.ts';
import { adminRoute, createRouter } from '../../core/router.ts';
import { findSubjects } from './audit-subjects.ts';

/** Who did what in the panel. Read only: events are never edited. */
export function createAuditRoutes({ services: { db } }: { readonly services: AppServices }) {
    const router = createRouter();
    router.openapi(
        adminRoute({
            method: 'get',
            path: '/admin/audit-events',
            tag: 'Auditoría',
            permission: 'audit:read',
            summary: 'Historial de cambios, del más reciente al más antiguo',
            request: { query: auditListQuerySchema },
            response: auditListResponseSchema
        }),
        async (c) => {
            const query = c.req.valid('query');
            const { actorId, action, entity, entityId, page, pageSize } = query;
            const where = and(
                actorId ? eq(auditEvents.actorId, actorId) : undefined,
                action && eq(auditEvents.action, action),
                entity && eq(auditEvents.entity, entity),
                entityId ? eq(auditEvents.entityId, entityId) : undefined
            );
            const { limit, offset } = pageWindow(query);
            const [rows, [total]] = await Promise.all([
                db
                    .select({ event: auditEvents, actor: { id: users.id, name: users.name } })
                    .from(auditEvents)
                    .leftJoin(users, eq(users.id, auditEvents.actorId))
                    .where(where)
                    .orderBy(desc(auditEvents.createdAt), desc(auditEvents.id))
                    .limit(limit)
                    .offset(offset),
                db.select({ value: count() }).from(auditEvents).where(where)
            ]);
            const subjectOf = await findSubjects({ db, events: rows.map(({ event }) => event) });
            const items = rows.map(({ event, actor }) => ({
                ...event,
                actor,
                subject: subjectOf(event)
            }));
            return c.json({ items, total: total?.value ?? 0, page, pageSize }, 200);
        }
    );
    return router;
}
