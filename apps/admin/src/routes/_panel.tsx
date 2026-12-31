import { createFileRoute, Outlet, redirect, useRouter } from '@tanstack/react-router';
import { PanelLayout } from '../components/layout/PanelLayout.tsx';
import { claimData, currentUserQuery } from '../features/session/session.ts';

/** Pages that need a session. The API checks it again in every request. */
export const Route = createFileRoute('/_panel')({
    ssr: false,
    beforeLoad: async ({ context, location }) => {
        const user = await context.queryClient.fetchQuery(currentUserQuery);
        if (user === null) {
            const volver = location.href === '/' ? undefined : location.href;
            throw redirect({ to: '/ingresar/', search: { volver } });
        }
        claimData({ queryClient: context.queryClient, userId: user.id });
        return { user };
    },
    component: PrivatePages
});

function PrivatePages() {
    const { user, queryClient } = Route.useRouteContext();
    const router = useRouter();
    const leave = async (): Promise<void> => {
        // The sign-in page sends back whoever still has a session.
        queryClient.setQueryData(currentUserQuery.queryKey, null);
        await router.navigate({ to: '/ingresar/', ignoreBlocker: true });
        queryClient.clear();
    };
    return (
        <PanelLayout user={user} onSignedOut={leave}>
            <Outlet />
        </PanelLayout>
    );
}
