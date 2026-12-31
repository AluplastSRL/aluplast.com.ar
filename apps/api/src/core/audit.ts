import { auditEvents, type Database } from '@repo/db';
import type { AuditAction, AuditChanges, AuditEntity } from '@repo/schemas';
import { stableJson } from './stable-json.ts';

/** Columns that change on every write and add no information. */
const IGNORED = new Set(['createdAt', 'updatedAt']);

/** Lists the fields that differ between two versions of a row. */
export function diffRows({
    before,
    after
}: {
    readonly before: object;
    readonly after: object;
}): AuditChanges {
    const previous = new Map<string, unknown>(Object.entries(before));
    return Object.fromEntries(
        Object.entries(after)
            .filter(
                ([key, value]) =>
                    !IGNORED.has(key) && stableJson(previous.get(key)) !== stableJson(value)
            )
            .map(([key, value]) => [key, { from: previous.get(key) ?? null, to: value ?? null }])
    );
}

/** Keeps the name of what is deleted for good: afterwards nothing else tells it. */
export const lastName = (name: string | null | undefined): AuditChanges | null =>
    name ? { name: { from: name, to: null } } : null;

/**
 * Records who did what. Call it inside the transaction of the change, so there is no
 * change without its trace. Never pass personal data of customers in `changes`.
 */
export async function recordAudit({
    db,
    actorId,
    action,
    entity,
    entityId,
    changes = null
}: {
    readonly db: Database;
    readonly actorId: string | null;
    readonly action: AuditAction;
    readonly entity: AuditEntity;
    readonly entityId: string | null;
    readonly changes?: AuditChanges | null;
}): Promise<void> {
    await db.insert(auditEvents).values({ actorId, action, entity, entityId, changes });
}
