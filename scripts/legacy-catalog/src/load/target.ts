const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const TEST_LABELS = new Set(['staging', 'stg', 'test', 'testing', 'qa', 'dev', 'pruebas']);
/** Endings such as `.com.ar`, under which each domain has three parts. */
const SHARED_SUFFIX = /\.[a-z]{2,4}\.[a-z]{2}$/;

/** API that receives the data. */
export interface Target {
    readonly origin: string;
    readonly isLocal: boolean;
}

/**
 * Accepts an API of this machine or one whose address says that it is for tests, such as
 * `api.staging.example.com` or `api-staging.example.com`. Everything else could be production
 * and is refused. There is no option to skip this on purpose.
 */
export function parseTarget({ url }: { readonly url: string }): Target {
    const { origin, protocol, hostname } = new URL(url);
    if (LOCAL_HOSTS.has(hostname)) return { origin, isLocal: true };
    // The domain itself does not count, such as `aluplast.dev` or `pruebas.com.ar`.
    const parts = hostname.split('.');
    const labels = parts
        .slice(0, SHARED_SUFFIX.test(hostname) ? -3 : -2)
        .flatMap((label) => label.split('-'));
    if (protocol !== 'https:' || !labels.some((label) => TEST_LABELS.has(label))) {
        throw new Error(
            `Rechazado: ${origin} no es local ni una dirección de pruebas con https. Este comando no se usa en producción.`
        );
    }
    return { origin, isLocal: false };
}
