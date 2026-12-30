import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GUARD_NAMES, type GuardName, runGuard } from './guards.ts';

const [name, rootArgument] = process.argv.slice(2);
const root = resolve(rootArgument ?? fileURLToPath(new URL('../../..', import.meta.url)));

const isGuardName = (value: string | undefined): value is GuardName =>
    GUARD_NAMES.some((guard) => guard === value);

if (!isGuardName(name)) {
    console.error(`Usage: cli.ts <${GUARD_NAMES.join('|')}> [root]`);
    process.exit(2);
}

const violations = runGuard({ name, root });
for (const { file, match } of violations) console.error(`${file}: ${match}`);
console.log(`Guard "${name}": ${violations.length === 0 ? 'OK' : 'FAILED'}`);
process.exit(violations.length === 0 ? 0 : 1);
