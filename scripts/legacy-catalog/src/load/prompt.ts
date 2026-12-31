import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';

/** Asks for the administrator in the terminal, without showing the password. */
export async function askAdministrator(): Promise<{
    readonly email: string;
    readonly password: string;
}> {
    if (!process.stdin.isTTY) {
        throw new Error('Definir LEGACY_LOAD_EMAIL y LEGACY_LOAD_PASSWORD, o usar una terminal');
    }
    let isMuted = false;
    const output = new Writable({
        write(chunk, encoding, done) {
            if (!isMuted) process.stdout.write(chunk, encoding);
            done();
        }
    });
    const terminal = createInterface({ input: process.stdin, output, terminal: true });
    try {
        const email = await terminal.question('Correo de un administrador: ');
        process.stdout.write('Contraseña: ');
        isMuted = true;
        const password = await terminal.question('');
        process.stdout.write('\n');
        return { email, password };
    } finally {
        terminal.close();
    }
}
