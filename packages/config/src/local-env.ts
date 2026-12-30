import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { parseEnv } from './env.schema.ts';

/**
 * Loads the `.env` file of an application into `process.env`, if there is one. Variables
 * that are already set win over the file. Development only: deployed environments
 * receive their variables from the platform.
 */
export function loadLocalEnv({ directory }: { readonly directory: string }): void {
    const file = join(directory, '.env');
    if (existsSync(file)) process.loadEnvFile(file);
}

/** Loads the local environment and returns the address of the development server. */
export function loadDevServerAddress({
    directory,
    defaultPort
}: {
    readonly directory: string;
    readonly defaultPort: number;
}): { readonly host: string; readonly port: number } {
    loadLocalEnv({ directory });
    const schema = z.object({
        HOST: z.string().min(1).default('127.0.0.1'),
        PORT: z.coerce.number().int().min(1).max(65535).default(defaultPort)
    });
    const env = parseEnv({ schema, source: process.env });
    return { host: env.HOST, port: env.PORT };
}
