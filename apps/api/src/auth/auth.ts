import { accounts, type Database, emailOutbox, sessions, users, verifications } from '@repo/db';
import type { Logger } from '@repo/logger';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, passwordSchema } from '@repo/schemas';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { eq } from 'drizzle-orm';
import { recordAudit } from '../core/audit.ts';
import type { ApiConfig } from '../core/config.ts';
import { revokePasswordLinks } from './password-link.ts';

/** Internal header with the visitor address already resolved by the API. */
export const RESOLVED_IP_HEADER = 'x-resolved-client-ip';

export const AUTH_PATH = '/api/auth';

const HOUR = 60 * 60;

/**
 * Email and password access for the panel, on top of Better Auth. There is no public
 * registration: users are created by an administrator from the panel.
 */
export function createAuth({
    db,
    config,
    logger
}: {
    readonly db: Database;
    readonly config: ApiConfig;
    readonly logger: Logger;
}) {
    /** A new password cancels the pending links and leaves its trace. */
    const afterNewPassword = async (userId: string): Promise<void> => {
        await revokePasswordLinks({ db, userId });
        await recordAudit({
            db,
            actorId: userId,
            action: 'update',
            entity: 'user',
            entityId: userId,
            changes: { password: { from: null, to: 'changed' } }
        });
    };

    const auth = betterAuth({
        appName: 'Aluplast',
        baseURL: config.apiUrl,
        basePath: AUTH_PATH,
        secret: config.authSecret,
        trustedOrigins: [config.adminUrl],
        telemetry: { enabled: false },
        database: drizzleAdapter(db, {
            provider: 'pg',
            schema: { users, sessions, accounts, verifications },
            usePlural: true,
            transaction: true
        }),
        user: {
            additionalFields: {
                role: { type: 'string', input: false, required: true },
                disabledAt: { type: 'date', input: false, required: false }
            }
        },
        session: { expiresIn: 7 * 24 * HOUR, updateAge: 24 * HOUR },
        emailAndPassword: {
            enabled: true,
            disableSignUp: true,
            minPasswordLength: PASSWORD_MIN_LENGTH,
            maxPasswordLength: PASSWORD_MAX_LENGTH,
            revokeSessionsOnPasswordReset: true,
            resetPasswordTokenExpiresIn: HOUR,
            // Only the request is saved. The sender creates the link when it sends the email.
            sendResetPassword: async ({ user, token }) => {
                const { internalAdapter } = await auth.$context;
                await internalAdapter.deleteVerificationByIdentifier(`reset-password:${token}`);
                const [stored] = await db
                    .select({ disabledAt: users.disabledAt })
                    .from(users)
                    .where(eq(users.id, user.id));
                if (stored === undefined || stored.disabledAt !== null) return;
                const hour = new Date().toISOString().slice(0, 13);
                await db
                    .insert(emailOutbox)
                    .values({
                        kind: 'password_reset',
                        recipient: user.email,
                        payload: { userId: user.id },
                        dedupeKey: `password_reset:${user.id}:${hour}`
                    })
                    .onConflictDoNothing();
            },
            onPasswordReset: async ({ user }) => afterNewPassword(user.id)
        },
        verification: { storeIdentifier: 'hashed' },
        hooks: {
            before: createAuthMiddleware(async (ctx) => {
                const isChange = ctx.path === '/change-password';
                if (!isChange && ctx.path !== '/reset-password') return;
                // The library only looks at the length. The link is still good after this.
                const { error } = passwordSchema.safeParse(ctx.body?.newPassword);
                if (error !== undefined) {
                    const message = error.issues[0]?.message ?? 'Invalid password';
                    throw new APIError('BAD_REQUEST', { message });
                }
                if (!isChange) return;
                // Whoever changes the password may be expelling somebody else.
                return { context: { body: { ...ctx.body, revokeOtherSessions: true } } };
            }),
            after: createAuthMiddleware(async (ctx) => {
                const userId = ctx.context.session?.user.id;
                const hasFailed = ctx.context.returned instanceof Error;
                if (ctx.path !== '/change-password' || hasFailed || userId === undefined) return;
                await afterNewPassword(userId);
            })
        },
        databaseHooks: {
            session: {
                create: {
                    before: async (session) => {
                        const [user] = await db
                            .select({ disabledAt: users.disabledAt })
                            .from(users)
                            .where(eq(users.id, session.userId))
                            .limit(1);
                        return user?.disabledAt === null;
                    }
                }
            }
        },
        rateLimit: {
            enabled: true,
            window: 60,
            max: 100,
            customRules: {
                '/sign-in/email': { window: 60, max: 5 },
                '/request-password-reset': { window: 60 * 15, max: 5 },
                '/reset-password': { window: 60, max: 10 },
                '/change-password': { window: 60, max: 5 }
            }
        },
        advanced: {
            // The library turns this check off under test unless it is explicit.
            disableOriginCheck: false,
            cookiePrefix: 'aluplast',
            useSecureCookies: config.isProduction,
            defaultCookieAttributes: { httpOnly: true, sameSite: 'lax' },
            ipAddress: { ipAddressHeaders: [RESOLVED_IP_HEADER] },
            database: { generateId: 'uuid' }
        },
        // Otherwise the library prints the failed query with its personal data. The routes
        // receive the error and answer with the common format.
        onAPIError: { throw: true },
        logger: {
            level: 'warn',
            log: (level, message) => {
                const write = level === 'error' ? logger.error : logger.warn;
                // Only the first line: the following ones can carry the values of a query.
                write({ message: 'Better Auth', context: { detail: message.split('\n')[0] } });
            }
        }
    });
    return auth;
}

export type Auth = ReturnType<typeof createAuth>;
