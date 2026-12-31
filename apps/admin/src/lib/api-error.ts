import type { ErrorCode, ErrorResponse } from '@repo/schemas';

/** Codes of the API plus the failures that happen before getting a valid answer. */
export type RequestErrorCode = ErrorCode | 'network' | 'timeout' | 'invalid_response';

type FieldError = NonNullable<ErrorResponse['error']['fields']>[number];

/** Failed request to the API. Its message is for developers: show `describeError`. */
export class ApiRequestError extends Error {
    readonly code: RequestErrorCode;
    readonly fields: readonly FieldError[];

    constructor({
        code,
        message,
        fields = []
    }: {
        readonly code: RequestErrorCode;
        readonly message: string;
        readonly fields?: readonly FieldError[];
    }) {
        super(message);
        this.name = 'ApiRequestError';
        this.code = code;
        this.fields = fields;
    }
}

const MESSAGES: Readonly<Record<RequestErrorCode, string>> = {
    validation_failed: 'Hay datos que no son válidos. Revíselos e intente de nuevo.',
    unauthenticated: 'Su sesión terminó. Ingrese de nuevo.',
    forbidden: 'No tiene permiso para hacer esto.',
    not_found: 'No se encontró. Es posible que lo hayan eliminado.',
    conflict: 'El cambio no se pudo hacer porque choca con otros datos. Actualice la página.',
    payload_too_large: 'El contenido es demasiado grande.',
    rate_limited: 'Hubo demasiados intentos. Espere unos minutos.',
    unavailable: 'El servicio no está disponible en este momento.',
    internal: 'Ocurrió un error inesperado. Intente de nuevo.',
    network: 'No se pudo conectar. Revise su conexión e intente de nuevo.',
    timeout:
        'El servidor tardó demasiado en responder. Si estaba guardando algo, revise si quedó guardado antes de intentar de nuevo.',
    invalid_response: 'La respuesta del servidor no es válida. Actualice la página.'
};

export type ErrorOverrides = Partial<Readonly<Record<RequestErrorCode, string>>>;

/** Text for the person who uses the panel. `overrides` explains a code in its context. */
export function describeError({
    error,
    overrides = {}
}: {
    readonly error: unknown;
    readonly overrides?: ErrorOverrides;
}): string {
    const code = error instanceof ApiRequestError ? error.code : 'internal';
    return overrides[code] ?? MESSAGES[code];
}

/** Tells whether a request failed for one specific reason. */
export function hasErrorCode({
    error,
    code
}: {
    readonly error: unknown;
    readonly code: RequestErrorCode;
}): boolean {
    return error instanceof ApiRequestError && error.code === code;
}
