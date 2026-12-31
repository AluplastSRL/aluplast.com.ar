import { accounts, type Database, sessions, users } from '@repo/db';
import type { User, UserInvite, UserListQuery, UserRole } from '@repo/schemas';
import { and, count, eq, exists, isNull, ne, sql } from 'drizzle-orm';
import {
    createPasswordLink,
    INVITATION_HOURS,
    revokePasswordLinks,
    SHARED_RECOVERY_HOURS
} from '../../auth/password-link.ts';
import { diffRows, recordAudit } from '../../core/audit.ts';
import type { AppServices } from '../../core/context.ts';
import { ApiError, notFound } from '../../core/errors.ts';
import { containsText, pageWindow } from '../../core/query.ts';

type Context = Pick<AppServices, 'db' | 'auth' | 'config'>;

/** Columns of a user plus whether they already chose a password. */
const selection = (db: Database) => ({
    id: users.id,
    name: users.name,
    email: users.email,
    role: users.role,
    disabledAt: users.disabledAt,
    createdAt: users.createdAt,
    updatedAt: users.updatedAt,
    hasPassword: sql<boolean>`${exists(
        db
            .select({ id: accounts.id })
            .from(accounts)
            .where(and(eq(accounts.userId, users.id), eq(accounts.providerId, 'credential')))
    )}`
});

interface UserRow {
    readonly id: string;
    readonly name: string;
    readonly email: string;
    readonly role: UserRole;
    readonly disabledAt: Date | null;
    readonly createdAt: Date;
    readonly updatedAt: Date;
    readonly hasPassword: boolean;
}

function toUser({ disabledAt, hasPassword, createdAt, updatedAt, ...user }: UserRow): User {
    return {
        ...user,
        status: disabledAt !== null ? 'disabled' : hasPassword ? 'active' : 'invited',
        createdAt: createdAt.toISOString(),
        updatedAt: updatedAt.toISOString()
    };
}

async function findUser({ db, id }: { readonly db: Database; readonly id: string }) {
    const [row] = await db.select(selection(db)).from(users).where(eq(users.id, id)).limit(1);
    if (row === undefined) throw notFound();
    return row;
}

/** Serializes the changes of roles and access, so two of them cannot remove every admin. */
async function lockAdministrators({ db }: { readonly db: Database }): Promise<void> {
    await db.execute(sql`select pg_advisory_xact_lock(hashtext('users:administrators'))`);
}

async function assertAnotherAdministrator({
    db,
    id
}: {
    readonly db: Database;
    readonly id: string;
}): Promise<void> {
    const [other] = await db
        .select(selection(db))
        .from(users)
        .where(
            and(
                eq(users.role, 'admin'),
                isNull(users.disabledAt),
                ne(users.id, id),
                exists(db.select().from(accounts).where(eq(accounts.userId, users.id)))
            )
        )
        .limit(1);
    if (other === undefined) {
        throw new ApiError({
            code: 'conflict',
            message: 'There must be at least one active administrator'
        });
    }
}

/** Lists the panel users by name. */
export async function listUsers({
    db,
    query
}: {
    readonly db: Database;
    readonly query: UserListQuery;
}) {
    const where = and(
        containsText({ columns: [users.name, users.email], text: query.q }),
        query.role === undefined ? undefined : eq(users.role, query.role)
    );
    const { limit, offset } = pageWindow(query);
    const [rows, [total]] = await Promise.all([
        db
            .select(selection(db))
            .from(users)
            .where(where)
            .orderBy(users.name, users.id)
            .limit(limit)
            .offset(offset),
        db.select({ value: count() }).from(users).where(where)
    ]);
    return {
        items: rows.map(toUser),
        total: total?.value ?? 0,
        page: query.page,
        pageSize: query.pageSize
    };
}

/** Creates a user without password and returns the link to choose it. */
export async function inviteUser({
    services,
    actorId,
    input
}: {
    readonly services: Context;
    readonly actorId: string;
    readonly input: UserInvite;
}) {
    const id = await services.db.transaction(async (tx) => {
        const [created] = await tx
            .insert(users)
            .values({ ...input, email: input.email.toLowerCase(), emailVerified: false })
            .returning({ id: users.id });
        if (created === undefined) throw notFound();
        await recordAudit({
            db: tx,
            actorId,
            action: 'invite',
            entity: 'user',
            entityId: created.id,
            changes: { role: { from: null, to: input.role } }
        });
        return created.id;
    });
    return linkFor({ services, id });
}

/** Replaces a lost or expired invitation. Previous links stop working. */
export async function renewInvitation({
    services,
    actorId,
    id
}: {
    readonly services: Context;
    readonly actorId: string;
    readonly id: string;
}) {
    return services.db.transaction(async (tx) => {
        await tx.select({ id: users.id }).from(users).where(eq(users.id, id)).for('update');
        const user = await findUser({ db: tx, id });
        if (user.hasPassword || user.disabledAt !== null) {
            throw new ApiError({ code: 'conflict', message: 'The user has no pending invitation' });
        }
        await recordAudit({ db: tx, actorId, action: 'invite', entity: 'user', entityId: id });
        return linkFor({ services: { ...services, db: tx }, id });
    });
}

/**
 * Creates a link for an active user who forgot the password. The current password keeps
 * working until a new one is chosen, and the audit shows who asked for the link.
 */
export async function createRecoveryLink({
    services,
    actorId,
    id
}: {
    readonly services: Context;
    readonly actorId: string;
    readonly id: string;
}) {
    return services.db.transaction(async (tx) => {
        await tx.select({ id: users.id }).from(users).where(eq(users.id, id)).for('update');
        const user = await findUser({ db: tx, id });
        if (!user.hasPassword || user.disabledAt !== null) {
            throw new ApiError({ code: 'conflict', message: 'The user is not active' });
        }
        await recordAudit({
            db: tx,
            actorId,
            action: 'update',
            entity: 'user',
            entityId: id,
            changes: { passwordLink: { from: null, to: 'created' } }
        });
        const { url, expiresAt } = await createPasswordLink({
            ...services,
            db: tx,
            userId: id,
            hours: SHARED_RECOVERY_HOURS
        });
        return { user: toUser(user), passwordUrl: url, expiresAt: expiresAt.toISOString() };
    });
}

async function linkFor({ services, id }: { readonly services: Context; readonly id: string }) {
    const { url, expiresAt } = await createPasswordLink({
        ...services,
        userId: id,
        hours: INVITATION_HOURS
    });
    const user = toUser(await findUser({ db: services.db, id }));
    return { user, invitationUrl: url, expiresAt: expiresAt.toISOString() };
}

/** Changes the role. The last active administrator cannot lose it. */
export async function changeRole({
    db,
    actorId,
    id,
    role
}: {
    readonly db: Database;
    readonly actorId: string;
    readonly id: string;
    readonly role: UserRole;
}): Promise<User> {
    return db.transaction(async (tx) => {
        await lockAdministrators({ db: tx });
        const before = await findUser({ db: tx, id });
        if (before.role === 'admin' && role !== 'admin') {
            await assertAnotherAdministrator({ db: tx, id });
        }
        await tx.update(users).set({ role }).where(eq(users.id, id));
        await recordAudit({
            db: tx,
            actorId,
            action: 'update',
            entity: 'user',
            entityId: id,
            changes: diffRows({ before: { role: before.role }, after: { role } })
        });
        return toUser(await findUser({ db: tx, id }));
    });
}

/** Disables or enables a user. Both close every session and cancel the pending links. */
export async function setUserAccess({
    db,
    actorId,
    id,
    enabled
}: {
    readonly db: Database;
    readonly actorId: string;
    readonly id: string;
    readonly enabled: boolean;
}): Promise<User> {
    return db.transaction(async (tx) => {
        await lockAdministrators({ db: tx });
        const before = await findUser({ db: tx, id });
        if (!enabled) {
            if (before.role === 'admin') await assertAnotherAdministrator({ db: tx, id });
        }
        // Also when enabling: a sign-in simultaneous with the disabling could leave a session.
        await tx.delete(sessions).where(eq(sessions.userId, id));
        await revokePasswordLinks({ db: tx, userId: id });
        await tx
            .update(users)
            .set({ disabledAt: enabled ? null : new Date() })
            .where(eq(users.id, id));
        await recordAudit({
            db: tx,
            actorId,
            action: enabled ? 'enable' : 'disable',
            entity: 'user',
            entityId: id
        });
        return toUser(await findUser({ db: tx, id }));
    });
}
