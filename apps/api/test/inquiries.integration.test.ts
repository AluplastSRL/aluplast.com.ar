import { randomUUID } from 'node:crypto';
import { emailOutbox, inquiries } from '@repo/db';
import {
    auditListResponseSchema,
    type InquiryAdminResponse,
    inquiryAdminResponseSchema,
    inquiryListResponseSchema
} from '@repo/schemas';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPanel, createTestApi, type Panel, type TestApi } from './support.ts';

let api: TestApi;
let admin: Panel;
let seller: Panel;
let editor: Panel;

beforeAll(async () => {
    api = await createTestApi();
    const users = await Promise.all([
        api.createUser('admin'),
        api.createUser('comercial'),
        api.createUser('user')
    ]);
    [admin, seller, editor] = users.map(({ cookie }) => createPanel({ api, cookie })) as [
        Panel,
        Panel,
        Panel
    ];
});
afterAll(async () => api.drop());

const build = (values: object = {}) => ({
    site: 'institutional',
    idempotencyKey: randomUUID(),
    name: 'Persona Ficticia',
    email: `${randomUUID()}@example.com`,
    message: 'Mensaje secreto de prueba',
    ...values
});
const send = async (body: object, headers = {}) =>
    api.request('/api/v1/inquiries', { method: 'POST', body, headers });
const savedFor = async (email: string) =>
    api.db.select().from(inquiries).where(eq(inquiries.email, email));
/** Sends an inquiry and returns it as the panel sees it. */
const place = async (values: object = {}): Promise<InquiryAdminResponse> => {
    const body = build(values);
    expect((await send(body)).status).toBe(200);
    const [saved] = await savedFor(body.email);
    return inquiryAdminResponseSchema.parse(await seller('GET', `/inquiries/${saved?.id}`));
};

describe('inquiry reception', () => {
    it('saves the message once, also if it is sent twice at the same time', async () => {
        const body = build({ phone: '(0345) 555-0100' });

        const answers = await Promise.all([send(body), send(body)]);
        const receipts = await Promise.all(answers.map(async (answer) => answer.json()));

        expect(answers.map(({ status }) => status)).toEqual([200, 200]);
        expect(receipts[0]).toEqual(receipts[1]);
        const saved = await savedFor(body.email);
        expect(saved).toMatchObject([{ status: 'new', phone: '(0345) 555-0100' }]);
        const notices = await api.db
            .select()
            .from(emailOutbox)
            .where(
                eq(emailOutbox.dedupeKey, `inquiry_notification:${saved[0]?.id}:ventas@example.com`)
            );
        expect(notices).toHaveLength(1);
        // Only the reference: the sender reads the message when it sends the email.
        expect(notices[0]?.payload).toEqual({ inquiryId: saved[0]?.id });
    });

    it('rejects the same key with another message', async () => {
        const body = build();
        await send(body);

        expect((await send({ ...body, message: 'Otro' })).status).toBe(409);
        expect(await savedFor(body.email)).toHaveLength(1);
    });

    it('discards in silence what fills the hidden field', async () => {
        const body = build({ website: 'https://spam.example' });

        expect((await send(body)).status).toBe(200);
        expect(await savedFor(body.email)).toHaveLength(0);
    });

    it('names the wrong field', async () => {
        const answer = await send(build({ email: 'nada' }));

        expect(answer.status).toBe(400);
        expect(await answer.json()).toMatchObject({ error: { fields: [{ path: 'email' }] } });
    });

    it('logs an unexpected failure without the data of the person', async () => {
        const body = build({ name: 'Persona Rechazada' });
        // The message of this failure has the data of the person.
        await api.db.execute(sql`
            create function fail_inquiry() returns trigger language plpgsql as
            $$ begin raise exception '% % %', new.name, new.email, new.message; end $$`);
        await api.db.execute(sql`
            create trigger fail_inquiry before insert on inquiries
            for each row execute function fail_inquiry()`);
        const before = api.logs.length;
        const answer = await send(body);
        await api.db.execute(sql`drop function fail_inquiry cascade`);

        expect(answer.status).toBe(500);
        const logged = api.logs.slice(before).join('\n');
        expect(logged).not.toBe('');
        for (const value of [body.name, body.email, body.message]) {
            expect(logged).not.toContain(value);
        }
    });

    it('limits how many each visitor sends', async () => {
        const headers = { 'x-test-ip': '203.0.113.50' };
        const answers = [];
        for (let index = 0; index < 11; index += 1) answers.push(await send(build(), headers));

        expect(answers.map(({ status }) => status)).toEqual([...Array(10).fill(200), 429]);
    });
});

describe('inquiry follow-up', () => {
    it('keeps who answered it, and only the first one can do it', async () => {
        const { id } = await place();

        const answered = await seller<InquiryAdminResponse>('POST', `/inquiries/${id}/answer`);
        await admin('POST', `/inquiries/${id}/answer`, undefined, 409);
        const reopened = await admin<InquiryAdminResponse>('POST', `/inquiries/${id}/reopen`);

        expect(answered).toMatchObject({
            status: 'answered',
            answeredBy: { name: 'Prueba comercial' }
        });
        expect(reopened).toMatchObject({ status: 'new', answeredBy: null, answeredAt: null });
        const trace = auditListResponseSchema.parse(
            await admin('GET', `/audit-events?entityId=${id}`)
        );
        expect(trace.items).toHaveLength(2);
        expect(trace.items[1]).toMatchObject({
            entity: 'inquiry',
            subject: { name: null },
            changes: { status: { from: 'new', to: 'answered' } }
        });
        expect(JSON.stringify(trace)).not.toContain('Persona Ficticia');
    });

    it('filters the list and hides the data of the server', async () => {
        const { id, email } = await place({ site: 'design', message: 'Busco un sillón' });
        const list = async (query: string) =>
            inquiryListResponseSchema.parse(await seller('GET', `/inquiries?${query}`));

        expect((await list('q=sill%C3%B3n')).items.map((item) => item.id)).toEqual([id]);
        expect((await list(`q=${email}&site=institutional`)).total).toBe(0);
        expect((await list(`q=${email}&status=answered`)).total).toBe(0);
        expect(Object.keys(await seller<object>('GET', `/inquiries/${id}`))).not.toEqual(
            expect.arrayContaining(['idempotencyKey'])
        );
    });

    it('is closed for who edits content', async () => {
        const { id } = await place();

        await editor('GET', '/inquiries', undefined, 403);
        await editor('POST', `/inquiries/${id}/answer`, undefined, 403);
        expect((await api.request('/api/v1/admin/inquiries')).status).toBe(401);
    });
});
