import { describe, expect, it } from 'vitest';
import { createLogger } from '../src/index.ts';

describe('createLogger', () => {
    it('redacts sensitive keys at any depth', () => {
        const lines: string[] = [];
        const logger = createLogger({ level: 'info', write: (line) => lines.push(line) });

        logger.info({ message: 'request', context: { user: { email: 'a@b.test', id: 1 } } });

        expect(lines).toEqual([
            '{"level":"info","message":"request","context":{"user":{"email":"[redacted]","id":1}}}'
        ]);
    });

    it('drops entries below the minimum level', () => {
        const lines: string[] = [];
        const logger = createLogger({ level: 'warn', write: (line) => lines.push(line) });

        logger.info({ message: 'ignored' });

        expect(lines).toHaveLength(0);
    });
});
