import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadDevServerAddress, loadLocalEnv } from '../src/index.ts';

let directory = '';

beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'local-env-'));
    // Registers the variables so they are restored after each test.
    for (const name of ['HOST', 'PORT', 'MEDIA_MODE']) vi.stubEnv(name, undefined);
});

afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(directory, { recursive: true, force: true });
});

describe('local environment', () => {
    it('loads the variables of the file', () => {
        writeFileSync(join(directory, '.env'), 'MEDIA_MODE=local\n');

        loadLocalEnv({ directory });

        expect(process.env.MEDIA_MODE).toBe('local');
    });

    it('keeps variables that are already set', () => {
        vi.stubEnv('PORT', '5000');
        writeFileSync(join(directory, '.env'), 'PORT=6000\n');

        const address = loadDevServerAddress({ directory, defaultPort: 4321 });

        expect(address.port).toBe(5000);
    });

    it('uses the defaults when there is no file', () => {
        const address = loadDevServerAddress({ directory, defaultPort: 4321 });

        expect(address).toEqual({ host: '127.0.0.1', port: 4321 });
    });

    it('rejects an invalid port', () => {
        writeFileSync(join(directory, '.env'), 'PORT=abc\n');

        const act = () => loadDevServerAddress({ directory, defaultPort: 4321 });

        expect(act).toThrow('Invalid environment variables: PORT');
    });
});
