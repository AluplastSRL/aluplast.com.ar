import { accounts, users } from '@repo/db';
import { userInviteSchema } from '@repo/schemas';
import { eq, sql } from 'drizzle-orm';
import { recordAudit } from '../core/audit.ts';
import type { AppServices } from '../core/context.ts';

/**
 * Creates the first administrator. It refuses to work once there is one: from then on
 * users are invited from the panel, where the action is attributed to a person.
 */
export async function createFirstAdmin({
    services: { db, auth },
    name,
    email,
    password
}: {
    readonly services: Pick<AppServices, 'db' | 'auth'>;
    readonly name: string;
    readonly email: string;
    readonly password: string;
}): Promise<{ readonly id: string }> {
    const input = userInviteSchema.parse({ name, email, role: 'admin' });
    const { password: passwords, options } = await auth.$context;
    const minimum = options.emailAndPassword?.minPasswordLength ?? 12;
    if (password.length < minimum || password.length > 128) {
        throw new Error(`The password must have between ${minimum} and 128 characters`);
    }
    const hash = await passwords.hash(password);
    return db.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext('users:administrators'))`);
        const existing = await tx
            .select({ id: users.id })
            .from(users)
            .where(eq(users.role, 'admin'))
            .limit(1);
        if (existing.length > 0) throw new Error('There is already an administrator');
        const [user] = await tx
            .insert(users)
            .values({ ...input, email: input.email.toLowerCase() })
            .returning({ id: users.id });
        if (user === undefined) throw new Error('The user was not created');
        await tx.insert(accounts).values({
            userId: user.id,
            accountId: user.id,
            providerId: 'credential',
            password: hash
        });
        await recordAudit({
            db: tx,
            actorId: null,
            action: 'create',
            entity: 'user',
            entityId: user.id
        });
        return user;
    });
}
