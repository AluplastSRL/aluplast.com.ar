import { join, resolve } from 'node:path';
import { env } from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { passwordSchema } from '@repo/schemas';
import { createHttpClient } from '../http-client.ts';
import { ORIGIN } from '../urls.ts';
import { createCachedSource } from './files.ts';
import { createJournal, createLoadApi, createLoadPlan, readManifests, runLoad } from './index.ts';
import { askAdministrator } from './prompt.ts';
import { parseTarget } from './target.ts';

const ROOT = resolve(fileURLToPath(new URL('../../../..', import.meta.url)));
/** Only for a local API. It is in the README on purpose: it protects nothing. */
const LOCAL_USERS_PASSWORD = 'aluplast de prueba';
const HELP = `Uso: pnpm legacy:load [opciones]
  --api <url>    API que recibe los datos (por defecto, http://localhost:4324)
  --skip-files   cargar solo los textos, sin fotos ni documentos
  --help         mostrar esta ayuda

Variables: LEGACY_LOAD_EMAIL y LEGACY_LOAD_PASSWORD, de un administrador (si faltan, se
preguntan), y LEGACY_LOAD_USERS_PASSWORD, la de los usuarios de prueba. La última es
obligatoria fuera de esta máquina.`;

async function main(): Promise<number> {
    if (env.CI) {
        console.error('Esta carga es manual y no se ejecuta en CI.');
        return 2;
    }
    const { values } = parseArgs({
        args: process.argv.slice(2).filter((arg) => arg !== '--'),
        options: {
            api: { type: 'string', default: 'http://localhost:4324' },
            'skip-files': { type: 'boolean', default: false },
            help: { type: 'boolean', default: false }
        }
    });
    if (values.help) {
        console.info(HELP);
        return 0;
    }
    const { origin, isLocal } = parseTarget({ url: values.api });
    const usersPassword =
        env.LEGACY_LOAD_USERS_PASSWORD ?? (isLocal ? LOCAL_USERS_PASSWORD : undefined);
    if (!passwordSchema.safeParse(usersPassword).success || usersPassword === undefined) {
        throw new Error('LEGACY_LOAD_USERS_PASSWORD tiene que tener entre 12 y 128 caracteres');
    }
    const plan = createLoadPlan({
        manifests: await readManifests({ dir: join(ROOT, 'data/legacy') })
    });
    const administrator =
        env.LEGACY_LOAD_EMAIL && env.LEGACY_LOAD_PASSWORD
            ? { email: env.LEGACY_LOAD_EMAIL, password: env.LEGACY_LOAD_PASSWORD }
            : await askAdministrator();
    const api = await createLoadApi({ origin, ...administrator });
    const journal = createJournal({ write: (line) => console.info(line) });
    const source = values['skip-files']
        ? null
        : createCachedSource({
              dir: join(ROOT, '.legacy-cache/files'),
              client: createHttpClient({ origin: ORIGIN, minIntervalMs: 400 })
          });

    console.info(`Cargando en ${origin}. La primera vez descarga las fotos y tarda más.`);
    await runLoad({ api, plan, source, usersPassword, journal });

    const { counts, problems } = journal;
    console.info(counts.size === 0 ? 'No faltaba nada.' : 'Creado:');
    for (const [what, count] of counts) console.info(`  ${what}: ${count}`);
    if (problems.length > 0) console.error(`Con ${problems.length} problemas, detallados arriba.`);
    return problems.length === 0 ? 0 : 1;
}

try {
    process.exitCode = await main();
} catch (error) {
    // Only the message: the rest could include what was sent.
    console.error(error instanceof Error ? error.message : 'Falló la carga');
    process.exitCode = 1;
}
