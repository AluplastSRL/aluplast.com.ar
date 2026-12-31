const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);

/**
 * Parses a connection that must be local, or throws. The driver lets query parameters
 * replace the host and the database, so addresses that have any are rejected.
 */
export function parseLocalConnection({
    connectionString
}: {
    readonly connectionString: string;
}): URL {
    const url = new URL(connectionString);
    if (!LOCAL_HOSTS.has(url.hostname) || url.search !== '') {
        throw new Error('Refused: this operation only works with a local database');
    }
    return url;
}
