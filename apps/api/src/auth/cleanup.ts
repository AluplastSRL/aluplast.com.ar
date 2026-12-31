import { type Database, sessions, verifications } from '@repo/db';
import { lte } from 'drizzle-orm';

/** Deletes the sessions and the password links that expired: they do not work anymore. */
export async function deleteExpiredAccess({ db }: { readonly db: Database }): Promise<{
    readonly sessions: number;
    readonly links: number;
}> {
    const now = new Date();
    const oldSessions = await db
        .delete(sessions)
        .where(lte(sessions.expiresAt, now))
        .returning({ id: sessions.id });
    const oldLinks = await db
        .delete(verifications)
        .where(lte(verifications.expiresAt, now))
        .returning({ id: verifications.id });
    return { sessions: oldSessions.length, links: oldLinks.length };
}
