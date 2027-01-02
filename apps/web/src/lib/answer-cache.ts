interface SavedAnswer<TAnswer> {
    readonly answer: TAnswer;
    readonly savedAt: number;
    /** Until when it is used without asking again. */
    readonly freshUntil: number;
}

/** Settings of a cache. With `lifetimeMs` in 0 it keeps nothing. */
interface CacheSettings<TAnswer> {
    readonly lifetimeMs: number;
    /** How long an old answer can still be used while there is no new one. */
    readonly rescueMs: number;
    /** After a failure, how long to wait before asking again. */
    readonly retryMs: number;
    readonly maxEntries: number;
    readonly isWorthKeeping: (answer: TAnswer) => boolean;
    /** Whether the old answer is better than this one. */
    readonly isFailure: (answer: TAnswer) => boolean;
    readonly now?: () => number;
}

/** Answers kept in the memory of the site. */
export interface AnswerCache<TAnswer> {
    /** Kept answer, or the one that `load` brings. */
    readonly read: (request: {
        readonly key: string;
        readonly load: () => Promise<TAnswer>;
    }) => Promise<TAnswer>;
}

/**
 * Keeps the last answers for a short time. Visitors who ask for the same at the same time share
 * a single request, and if the API stops answering, the last good answer is still used for a while.
 */
export function createAnswerCache<TAnswer>({
    lifetimeMs,
    rescueMs,
    retryMs,
    maxEntries,
    isWorthKeeping,
    isFailure,
    now = Date.now
}: CacheSettings<TAnswer>): AnswerCache<TAnswer> {
    const saved = new Map<string, SavedAnswer<TAnswer>>();
    const pending = new Map<string, Promise<TAnswer>>();

    const save = ({ key, answer }: { readonly key: string; readonly answer: TAnswer }): void => {
        // The one that was saved first goes first in the map.
        saved.delete(key);
        saved.set(key, { answer, savedAt: now(), freshUntil: now() + lifetimeMs });
        const [oldest] = saved.keys();
        if (saved.size > maxEntries && oldest !== undefined) saved.delete(oldest);
    };

    return {
        read: async ({ key, load }) => {
            if (lifetimeMs === 0) return load();
            const kept = saved.get(key);
            if (kept && now() < kept.freshUntil) return kept.answer;
            const shared = pending.get(key);
            if (shared) return shared;
            const request = (async () => {
                const answer = await load();
                if (isWorthKeeping(answer)) save({ key, answer });
                else if (!isFailure(answer)) saved.delete(key);
                else if (kept && now() - kept.savedAt < rescueMs) {
                    // The next visitors do not wait for an API that is not answering.
                    saved.set(key, { ...kept, freshUntil: now() + retryMs });
                    return kept.answer;
                }
                return answer;
            })();
            pending.set(key, request);
            try {
                return await request;
            } finally {
                pending.delete(key);
            }
        }
    };
}
