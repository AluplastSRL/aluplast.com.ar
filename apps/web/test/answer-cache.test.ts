import { describe, expect, it, vi } from 'vitest';
import { createAnswerCache } from '../src/lib/answer-cache.ts';

type Answer = 'good' | 'new' | 'missing' | 'failed';

function setUp({ lifetimeMs = 60, maxEntries = 10 } = {}) {
    const clock = { now: 0 };
    const cache = createAnswerCache<Answer>({
        lifetimeMs,
        rescueMs: 600,
        retryMs: 10,
        maxEntries,
        isWorthKeeping: (answer) => answer === 'good' || answer === 'new',
        isFailure: (answer) => answer === 'failed',
        now: () => clock.now
    });
    const ask = (answer: Answer, key = '/news') => {
        const load = vi.fn(async () => answer);
        return { load, result: cache.read({ key, load }) };
    };
    return { clock, ask };
}

describe('createAnswerCache', () => {
    it('asks again only when the answer is old', async () => {
        const { clock, ask } = setUp();
        await ask('good').result;

        clock.now = 59;
        const soon = ask('new');
        await expect(soon.result).resolves.toBe('good');
        expect(soon.load).not.toHaveBeenCalled();

        clock.now = 60;
        await expect(ask('new').result).resolves.toBe('new');
    });

    it('shares one request between those who ask at the same time', async () => {
        const { ask } = setUp();
        const first = ask('good');
        const second = ask('new');

        await expect(Promise.all([first.result, second.result])).resolves.toEqual(['good', 'good']);
        expect(second.load).not.toHaveBeenCalled();
    });

    it('uses the last good answer while the API fails, but not forever', async () => {
        const { clock, ask } = setUp();
        await ask('good').result;

        clock.now = 100;
        await expect(ask('failed').result).resolves.toBe('good');
        clock.now = 700;
        await expect(ask('failed').result).resolves.toBe('failed');
    });

    it('does not ask again right after a failure', async () => {
        const { clock, ask } = setUp();
        await ask('good').result;
        clock.now = 100;
        await ask('failed').result;

        clock.now = 109;
        const soon = ask('new');
        await expect(soon.result).resolves.toBe('good');
        expect(soon.load).not.toHaveBeenCalled();
        clock.now = 110;
        await expect(ask('new').result).resolves.toBe('new');
    });

    it('forgets what was deleted instead of rescuing it', async () => {
        const { clock, ask } = setUp();
        await ask('good').result;

        clock.now = 100;
        await expect(ask('missing').result).resolves.toBe('missing');
        await expect(ask('failed').result).resolves.toBe('failed');
    });

    it('keeps a limited number of answers', async () => {
        const { ask } = setUp({ maxEntries: 1 });
        await ask('good', '/a').result;
        await ask('good', '/b').result;

        const again = ask('new', '/a');
        await expect(again.result).resolves.toBe('new');
    });

    it('keeps nothing when it is turned off', async () => {
        const { ask } = setUp({ lifetimeMs: 0 });
        await ask('good').result;

        await expect(ask('new').result).resolves.toBe('new');
    });
});
