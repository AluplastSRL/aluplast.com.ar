import type { InquiryInsert } from '@repo/schemas';
import { readRejectedPath } from './rejection.ts';

/** Inquiry with what somebody wrote in the contact form. */
export function toInquiry({
    fields
}: {
    readonly fields: FormData;
}): Omit<InquiryInsert, 'idempotencyKey'> {
    const read = (name: string) => String(fields.get(name) ?? '').trim();
    return {
        site: 'institutional',
        name: read('name'),
        email: read('email'),
        phone: read('phone') || null,
        message: read('message'),
        website: read('website')
    };
}

/** Explains why an inquiry was not received, and the field to check if it is only one. */
export function explainInquiryProblem({
    status,
    body
}: {
    readonly status: number | null;
    readonly body: unknown;
}): { readonly message: string; readonly field: string | null } {
    if (status === 429) {
        return {
            message: 'Ya se enviaron varias consultas desde su conexión. Espere unos minutos.',
            field: null
        };
    }
    if (status === 400) {
        return { message: 'Revise sus datos.', field: readRejectedPath({ body }) };
    }
    return {
        message: 'No pudimos enviar su consulta. No perdió nada: intente de nuevo en un momento.',
        field: null
    };
}
