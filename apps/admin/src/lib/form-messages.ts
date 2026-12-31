import { z } from 'zod';

const FORMATS: Readonly<Record<string, string>> = {
    email: 'Escriba un correo válido, por ejemplo nombre@empresa.com.',
    url: 'Escriba una dirección web completa, que empiece con https://.'
};

type Issue = Parameters<z.core.$ZodErrorMap>[0];

/** Text of a validation issue for the person who fills the form. */
export function describeIssue(issue: Issue): string {
    const isEmpty = issue.input === undefined || issue.input === null || issue.input === '';
    if (isEmpty) return 'Complete este campo.';
    if (issue.code === 'too_small') {
        return issue.origin === 'string'
            ? `Use al menos ${issue.minimum} caracteres.`
            : `El mínimo es ${issue.minimum}.`;
    }
    if (issue.code === 'too_big') {
        return issue.origin === 'string'
            ? `Use hasta ${issue.maximum} caracteres.`
            : `El máximo es ${issue.maximum}.`;
    }
    if (issue.code === 'invalid_value') return 'Elija una de las opciones.';
    if (issue.code === 'invalid_format') return FORMATS[issue.format] ?? 'Revise el formato.';
    return 'Revise este dato.';
}

/** Makes the shared schemas answer in Spanish inside the panel. */
export function configureFormMessages(): void {
    z.config({ localeError: describeIssue });
}
