import { type Database, emailOutbox } from '@repo/db';
import type { Logger } from '@repo/logger';
import type { EmailKind } from '@repo/schemas';
import { and, asc, eq, inArray, lte } from 'drizzle-orm';

const BATCH = 20;
const MAX_ATTEMPTS = 6;
const LEASE_MINUTES = 5;

/** Delivers one email. Brevo will be another implementation. */
export interface EmailSender {
    readonly send: (email: {
        readonly id: string;
        readonly kind: EmailKind;
        readonly recipient: string;
        readonly payload: Readonly<Record<string, string>>;
    }) => Promise<void>;
}

/** Development sender: it sends nothing and only says what kind of email it was. */
export function createSilentSender({ logger }: { readonly logger: Logger }): EmailSender {
    return {
        send: async ({ id, kind }) =>
            logger.info({ message: 'Email not sent: development', context: { id, kind } })
    };
}

const inMinutes = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();

/**
 * Sends the pending emails. Each one is reserved before sending it, so two processes do
 * not send the same; if a process dies, the reservation expires and it is tried again.
 */
export async function processOutbox({
    db,
    sender
}: {
    readonly db: Database;
    readonly sender: EmailSender;
}): Promise<{ readonly sent: number; readonly failed: number }> {
    const reserved = await db.transaction(async (tx) => {
        const due = await tx
            .select({ id: emailOutbox.id })
            .from(emailOutbox)
            .where(
                and(
                    eq(emailOutbox.status, 'pending'),
                    lte(emailOutbox.nextAttemptAt, new Date().toISOString())
                )
            )
            .orderBy(asc(emailOutbox.nextAttemptAt))
            .limit(BATCH)
            .for('update', { skipLocked: true });
        const ids = due.map((row) => row.id);
        return tx
            .update(emailOutbox)
            .set({ nextAttemptAt: inMinutes(LEASE_MINUTES) })
            .where(inArray(emailOutbox.id, ids))
            .returning();
    });
    let sent = 0;
    for (const email of reserved) {
        const attempts = email.attempts + 1;
        const isEmail = eq(emailOutbox.id, email.id);
        try {
            await sender.send(email);
        } catch (error) {
            await db
                .update(emailOutbox)
                .set({
                    status: attempts >= MAX_ATTEMPTS ? 'failed' : 'pending',
                    attempts,
                    // Only the type: the message of a provider can repeat the address.
                    lastError: error instanceof Error ? error.name : 'unknown',
                    nextAttemptAt: inMinutes(2 ** attempts)
                })
                .where(isEmail);
            continue;
        }
        await db
            .update(emailOutbox)
            .set({ status: 'sent', attempts, sentAt: inMinutes(0), lastError: null })
            .where(isEmail);
        sent += 1;
    }
    return { sent, failed: reserved.length - sent };
}

/** Processes the pending emails periodically until it is stopped. Stopping waits for the current batch. */
export function startEmailWorker({
    db,
    sender,
    logger,
    everyMs = 30_000
}: {
    readonly db: Database;
    readonly sender: EmailSender;
    readonly logger: Logger;
    readonly everyMs?: number;
}): { readonly stop: () => Promise<void> } {
    let current: Promise<void> | null = null;
    const run = async (): Promise<void> => {
        try {
            await processOutbox({ db, sender });
        } catch (error) {
            const name = error instanceof Error ? error.name : 'unknown';
            logger.error({ message: 'Email worker failed', context: { error: name } });
        } finally {
            current = null;
        }
    };
    const timer = setInterval(() => {
        current ??= run();
    }, everyMs);
    timer.unref();
    return {
        stop: async () => {
            clearInterval(timer);
            await current;
        }
    };
}
