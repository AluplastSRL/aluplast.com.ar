import { describe, expect, it } from 'vitest';
import { explainInquiryProblem, toInquiry } from '../src/lib/contact-form.ts';

describe('the contact form', () => {
    it('sends what was written, without the empty phone', () => {
        const fields = new FormData();
        fields.set('name', ' Ana ');
        fields.set('email', 'ana@example.com');
        fields.set('phone', ' ');
        fields.set('message', 'Hola');

        expect(toInquiry({ fields })).toEqual({
            site: 'institutional',
            name: 'Ana',
            email: 'ana@example.com',
            phone: null,
            message: 'Hola',
            website: ''
        });
    });

    it('explains what to do with each problem', () => {
        const body = { error: { fields: [{ path: 'email' }] } };

        expect(explainInquiryProblem({ status: 400, body }).field).toBe('email');
        expect(explainInquiryProblem({ status: 429, body: null }).message).toContain('Espere');
        expect(explainInquiryProblem({ status: null, body: null })).toMatchObject({
            field: null,
            message: expect.stringContaining('intente de nuevo')
        });
    });
});
