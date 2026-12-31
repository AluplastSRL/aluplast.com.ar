import type { Logger } from '@repo/logger';

export interface PeriodicTask {
    /** Stops the repetitions and waits for the current one. */
    readonly stop: () => Promise<void>;
}

/** Repeats a task, never twice at the same time. A failure is logged and does not stop it. */
export function startPeriodicTask({
    name,
    run,
    logger,
    everyMs
}: {
    readonly name: string;
    readonly run: () => Promise<unknown>;
    readonly logger: Logger;
    readonly everyMs: number;
}): PeriodicTask {
    let current: Promise<void> | null = null;
    const attempt = async (): Promise<void> => {
        try {
            await run();
        } catch (error) {
            // Only the type: a message of the database can include personal data.
            const type = error instanceof Error ? error.name : 'unknown';
            logger.error({ message: `${name} failed`, context: { error: type } });
        } finally {
            current = null;
        }
    };
    const timer = setInterval(() => {
        current ??= attempt();
    }, everyMs);
    timer.unref();
    return {
        stop: async () => {
            clearInterval(timer);
            await current;
        }
    };
}
