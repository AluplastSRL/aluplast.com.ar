import { randomUUID } from 'node:crypto';
import { emailOutbox } from '@repo/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    type EmailSender,
    processOutbox,
    startEmailWorker
} from '../src/features/emails/email-worker.ts';
import { createTestApi, type TestApi } from './support.ts';

let api: TestApi;

beforeAll(async () => {
    api = await createTestApi();
});
afterAll(async () => api.drop());
beforeEach(async () => {
    await api.db.delete(emailOutbox);
});

const PAST = '2020-01-01T00:00:00.000Z';
const add = async (values: { attempts?: number } = {}) => {
    const [row] = await api.db
        .insert(emailOutbox)
        .values({
            kind: 'order_copy',
            recipient: 'persona@example.com',
            payload: { orderId: randomUUID() },
            dedupeKey: randomUUID(),
            nextAttemptAt: PAST,
            ...values
        })
        .returning();
    if (row === undefined) throw new Error('Email not created');
    return row.id;
};
const find = async (id: string) => {
    const [row] = await api.db.select().from(emailOutbox).where(eq(emailOutbox.id, id));
    if (row === undefined) throw new Error('Email not found');
    return row;
};
const minutesUntil = (date: string) => (new Date(date).getTime() - Date.now()) / 60_000;
const failing: EmailSender = {
    send: async () => {
        throw new TypeError('no connection');
    }
};

describe('email worker', () => {
    it('sends again what a process left half done, once its reservation expires', async () => {
        const id = await add();
        const sent: string[] = [];
        const sender: EmailSender = {
            send: async (email) => {
                sent.push(email.id);
            }
        };
        let abandon: (() => void) | undefined;
        const abandoned = processOutbox({
            db: api.db,
            sender: {
                send: () =>
                    new Promise<void>((_, reject) => {
                        abandon = () => reject(new Error('stopped'));
                    })
            }
        });
        await vi.waitFor(() => expect(abandon).toBeDefined());

        const reserved = await find(id);
        const early = await processOutbox({ db: api.db, sender });
        await api.db.update(emailOutbox).set({ nextAttemptAt: PAST });
        const late = await processOutbox({ db: api.db, sender });
        abandon?.();
        await abandoned;

        expect(minutesUntil(reserved.nextAttemptAt)).toBeGreaterThan(4.5);
        expect(minutesUntil(reserved.nextAttemptAt)).toBeLessThanOrEqual(5);
        expect(early).toEqual({ sent: 0, failed: 0 });
        expect(late).toEqual({ sent: 1, failed: 0 });
        expect(sent).toEqual([id]);
    });

    it.each([
        [0, 2],
        [3, 16]
    ])('after %i failures waits %i minutes for the next attempt', async (attempts, minutes) => {
        const id = await add({ attempts });

        await processOutbox({ db: api.db, sender: failing });

        const row = await find(id);
        expect(row).toMatchObject({ status: 'pending', attempts: attempts + 1 });
        expect(minutesUntil(row.nextAttemptAt)).toBeGreaterThan(minutes - 0.5);
        expect(minutesUntil(row.nextAttemptAt)).toBeLessThanOrEqual(minutes);
    });

    it('does not stop the others when one fails', async () => {
        const ids = [await add(), await add()];
        let wrong: string | undefined;

        const result = await processOutbox({
            db: api.db,
            sender: {
                send: async ({ id }) => {
                    // The first one, whichever it is: the other still has to be sent.
                    wrong ??= id;
                    if (id === wrong) throw new TypeError('rejected');
                }
            }
        });

        expect(result).toEqual({ sent: 1, failed: 1 });
        for (const id of ids) {
            expect((await find(id)).status).toBe(id === wrong ? 'pending' : 'sent');
        }
    });

    it('keeps working after the database fails, without personal data in the logs', async () => {
        const id = await add();
        const { logger } = api.services;
        const transaction = vi
            .spyOn(api.db, 'transaction')
            .mockRejectedValueOnce(new TypeError('failed with persona@example.com'));
        const worker = startEmailWorker({
            db: api.db,
            logger,
            sender: { send: async () => {} },
            everyMs: 5
        });

        await vi.waitFor(async () => expect((await find(id)).status).toBe('sent'));
        await worker.stop();
        transaction.mockRestore();

        const failures = api.logs.filter((line) => line.includes('Email worker failed'));
        expect(failures).toHaveLength(1);
        expect(failures[0]).toContain('TypeError');
        expect(failures[0]).not.toContain('persona@example.com');
    });
});
