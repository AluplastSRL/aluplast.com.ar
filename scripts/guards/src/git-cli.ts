import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { checkCommitMessage, findSecrets, type TextFile } from './git-checks.ts';

const git = (...args: readonly string[]): string =>
    execFileSync('git', args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });

/** Reads tracked files, or the staged version of the files about to be committed. */
function readFiles({ staged }: { readonly staged: boolean }): TextFile[] {
    const names = staged
        ? git('diff', '--cached', '--name-only', '--diff-filter=ACMRT', '-z').split('\0')
        : null;
    const selected = names === null ? null : new Set(names);
    // Mode 160000 is a submodule, which has no content of its own.
    return git('ls-files', '--stage', '-z')
        .split('\0')
        .filter((entry) => entry !== '' && !entry.startsWith('160000 '))
        .map((entry) => entry.slice(entry.indexOf('\t') + 1))
        .filter((path) => selected === null || selected.has(path))
        .map((path) => ({ path, content: git('show', `:${path}`) }))
        .filter(({ content }) => !content.includes('\0'));
}

const [command, argument] = process.argv.slice(2);
let problems: string[];

if (command === 'secrets') {
    const files = readFiles({ staged: argument === '--staged' });
    problems = findSecrets({ files }).map(({ path, line, kind }) => `${path}:${line}: ${kind}`);
} else if (command === 'message' && argument !== undefined) {
    problems = checkCommitMessage({ message: readFileSync(argument, 'utf8') });
} else {
    console.error('Usage: git-cli.ts secrets [--staged] | message <file>');
    process.exit(2);
}

for (const problem of problems) console.error(problem);
console.log(`Guard "${command}": ${problems.length === 0 ? 'OK' : 'FAILED'}`);
process.exit(problems.length === 0 ? 0 : 1);
