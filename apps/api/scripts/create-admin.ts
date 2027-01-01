import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { apiEnvSchema, parseEnv } from '@repo/config';
import { createDbClient } from '@repo/db';
import { createLogger } from '@repo/logger';
import { createAuth } from '../src/auth/auth.ts';
import { createFirstAdmin } from '../src/auth/first-admin.ts';
import { createApiConfig } from '../src/core/config.ts';
import { applyDevelopmentEnv } from '../src/dev-env.ts';

applyDevelopmentEnv();
const env = parseEnv({ schema: apiEnvSchema, source: process.env });

if (!process.stdin.isTTY) {
    throw new Error('Run this command in a terminal: the password is typed, never passed');
}

let isMuted = false;
const output = new Writable({
    write(chunk, encoding, done) {
        if (!isMuted) process.stdout.write(chunk, encoding);
        done();
    }
});
const terminal = createInterface({ input: process.stdin, output, terminal: true });

/** Asks for a value without showing what is typed. */
async function askHidden(question: string): Promise<string> {
    process.stdout.write(question);
    isMuted = true;
    const answer = await terminal.question('');
    isMuted = false;
    process.stdout.write('\n');
    return answer;
}

const database = createDbClient({ connectionString: env.DATABASE_URL });
try {
    const name = await terminal.question('Nombre: ');
    const email = await terminal.question('Correo: ');
    const password = await askHidden(
        'Contraseña (8 caracteres o más, con minúscula, mayúscula, número y carácter especial): '
    );
    if (password !== (await askHidden('Repita la contraseña: '))) {
        throw new Error('Las contraseñas no coinciden');
    }
    const { db } = database;
    const config = createApiConfig({ env });
    const auth = createAuth({ db, config, logger: createLogger({ level: 'error' }) });
    await createFirstAdmin({ services: { db, auth }, name, email, password });
    process.stdout.write('Administrador creado.\n');
} finally {
    terminal.close();
    await database.close();
}
