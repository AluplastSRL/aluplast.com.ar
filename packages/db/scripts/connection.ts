const LOCAL_URL = 'postgres://aluplast:aluplast@127.0.0.1:5440/aluplast';

/** Connection of the maintenance scripts. Without `DATABASE_URL` it is the local one. */
export function readConnection(): string {
    return process.env.DATABASE_URL ?? LOCAL_URL;
}
