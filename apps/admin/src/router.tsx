import { createRouter } from '@tanstack/react-router';
import { ErrorState, LoadingState } from './components/ui/messages.tsx';
import { currentUserQuery } from './features/session/session.ts';
import { configureFormMessages } from './lib/form-messages.ts';
import { createQueryClient } from './lib/query-client.ts';
import { routeTree } from './routeTree.gen';

/** Router factory required by TanStack Start. */
export function getRouter() {
    configureFormMessages();
    const queryClient = createQueryClient({
        onSessionEnd: () => {
            queryClient.setQueryData(currentUserQuery.queryKey, null);
            // The guard of the private pages sends to the sign-in page and back.
            void router.invalidate();
        },
        onForbidden: () => {
            // Somebody changed the role, or another user signed in from another tab.
            void queryClient
                .invalidateQueries({ queryKey: currentUserQuery.queryKey })
                .then(() => router.invalidate());
        }
    });
    const router = createRouter({
        routeTree,
        context: { queryClient },
        trailingSlash: 'always',
        scrollRestoration: true,
        defaultPendingComponent: LoadingState,
        defaultErrorComponent: ({ error }) => (
            <ErrorState error={error} onRetry={() => void router.invalidate()} />
        )
    });
    return router;
}
