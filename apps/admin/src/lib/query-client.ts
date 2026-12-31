import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { ApiRequestError, hasErrorCode } from './api-error.ts';

declare module '@tanstack/react-query' {
    interface Register {
        /** `isPublic` marks requests where a 401 does not mean that the session ended. */
        mutationMeta: { readonly isPublic?: boolean };
    }
}

/** Failures that can be solved by trying again. */
const TRANSIENT = new Set(['network', 'unavailable', 'internal']);

/**
 * Data cache of the panel. `onSessionEnd` runs when the API
 * rejects the session and `onForbidden` when the permissions are not the expected ones.
 */
export function createQueryClient({
    onSessionEnd,
    onForbidden
}: {
    readonly onSessionEnd: () => void;
    readonly onForbidden: () => void;
}) {
    const check = (error: unknown): void => {
        if (hasErrorCode({ error, code: 'unauthenticated' })) onSessionEnd();
        if (hasErrorCode({ error, code: 'forbidden' })) onForbidden();
    };
    return new QueryClient({
        queryCache: new QueryCache({ onError: check }),
        mutationCache: new MutationCache({
            onError: (error, _variables, _result, mutation) => {
                if (mutation.meta?.isPublic !== true) check(error);
            }
        }),
        defaultOptions: {
            queries: {
                staleTime: 10_000,
                retry: (failures, error) =>
                    failures < 2 && error instanceof ApiRequestError && TRANSIENT.has(error.code)
            }
        }
    });
}
