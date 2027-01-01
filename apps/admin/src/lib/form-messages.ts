import { zodResolver } from '@hookform/resolvers/zod';
import type { FieldValues, Resolver } from 'react-hook-form';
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
    if (Number.isNaN(issue.input)) return 'Escriba un número.';
    if (issue.code === 'too_small') {
        if (issue.origin === 'array') return 'Agregue al menos uno.';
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

/** Messages that the shared schemas write for developers, for the person who fills a form. */
const TRANSLATIONS: Readonly<Record<string, string>> = {
    'Must be lowercase words separated by hyphens':
        'Use minúsculas sin acentos, números y guiones, por ejemplo linea-nueva.',
    'Must have lowercase, uppercase, a number and a symbol':
        'Revise las reglas de la contraseña: falta algún tipo de carácter.',
    'Must be the same password': 'Las contraseñas no coinciden.',
    'Images need a description': 'Describa la foto.',
    'Sites must be unique': 'Hay un sitio repetido.',
    'Must be a single line': 'Escríbalo en una sola línea.',
    'Must not have control characters': 'Tiene caracteres que no se pueden guardar.',
    'Must be a #rrggbb color': 'Escriba el color como #1a2b3c.',
    'Must not be lower than min': 'No puede ser menor que el mínimo.',
    'Must be a phone number': 'Escriba un teléfono, por ejemplo +54 3446 123456.',
    'Must be an internal path':
        'Escriba una página del sitio, por ejemplo /contacto/, o una dirección que empiece con https://.',
    'Must be a path without query':
        'Escriba solo lo que sigue al dominio, por ejemplo /contacto/, sin espacios ni signos ? o #.',
    'Must end with a slash': 'Tiene que terminar con una barra, por ejemplo /contacto/.',
    'Must not contain .html': 'Las direcciones nuevas no llevan .html.',
    'Must be different from the old path': 'Tiene que ser distinta de la dirección anterior.',
    'Is the address of a published page':
        'Es la dirección de una página publicada, que dejaría de verse.',
    'Is another redirect. Use its destination':
        'Esa dirección también redirige. Use directamente su destino.',
    'Must be an existing branch': 'Esa sucursal ya no existe. Elija otra.'
};

const UNKNOWN = 'Revise este dato.';

/** Text for a message of the API about one field. */
export const translateMessage = (message: string): string => TRANSLATIONS[message] ?? UNKNOWN;

function translate(errors: unknown): unknown {
    if (Array.isArray(errors)) return errors.map(translate);
    if (typeof errors !== 'object' || errors === null) return errors;
    if ('message' in errors && 'type' in errors) {
        const { message, type } = errors;
        const known = TRANSLATIONS[String(message)];
        const text = known ?? (type === 'custom' ? UNKNOWN : message);
        return { ...errors, message: text };
    }
    return Object.fromEntries(
        Object.entries(errors).map(([name, value]) => [name, translate(value)])
    );
}

/** Validates a form with a shared schema and explains every error in Spanish. */
export function formResolver<TValues extends FieldValues>({
    schema
}: {
    readonly schema: z.ZodType<TValues, TValues>;
}): Resolver<TValues> {
    const resolve = zodResolver(schema);
    return async (...input) => {
        const result = await resolve(...input);
        return { ...result, errors: translate(result.errors) } as typeof result;
    };
}
