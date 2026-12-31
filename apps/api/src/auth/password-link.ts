import { randomBytes } from 'node:crypto';
import { type Database, verifications } from '@repo/db';
import { eq } from 'drizzle-orm';
import type { ApiConfig } from '../core/config.ts';
import type { Auth } from './auth.ts';

/** Page of the panel where a password is chosen. */
const SET_PASSWORD_PATH = '/definir-contrasena/';

export const INVITATION_HOURS = 72;
export const RECOVERY_HOURS = 1;
/** Longer than an email because an administrator delivers it by hand. */
export const SHARED_RECOVERY_HOURS = 24;

/** Cancels every link of a user. Better Auth keeps the old ones valid otherwise. */
export async function revokePasswordLinks({
    db,
    userId
}: {
    readonly db: Database;
    readonly userId: string;
}): Promise<void> {
    await db.delete(verifications).where(eq(verifications.value, userId));
}

/**
 * Creates a single-use link to choose a password and cancels the previous ones. Better
 * Auth consumes the token. Never write the link to a log or to the database.
 */
export async function createPasswordLink({
    db,
    auth,
    config,
    userId,
    hours
}: {
    readonly db: Database;
    readonly auth: Auth;
    readonly config: ApiConfig;
    readonly userId: string;
    readonly hours: number;
}): Promise<{ readonly url: string; readonly expiresAt: Date }> {
    await revokePasswordLinks({ db, userId });
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000);
    const { internalAdapter } = await auth.$context;
    await internalAdapter.createVerificationValue({
        identifier: `reset-password:${token}`,
        value: userId,
        expiresAt
    });
    const url = new URL(SET_PASSWORD_PATH, config.adminUrl);
    // In the fragment the token never reaches server logs nor the Referer header.
    url.hash = new URLSearchParams({ token }).toString();
    return { url: url.toString(), expiresAt };
}
