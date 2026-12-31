import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    createRootRouteWithContext,
    HeadContent,
    Link,
    Outlet,
    Scripts
} from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { NotificationsProvider } from '../components/ui/messages.tsx';
import { API_URL_META, getApiUrl } from '../lib/api-url.ts';
import stylesUrl from '../styles.css?url';

export const Route = createRootRouteWithContext<{ readonly queryClient: QueryClient }>()({
    head: () => ({
        meta: [
            { charSet: 'utf-8' },
            { name: 'viewport', content: 'width=device-width, initial-scale=1' },
            { name: 'robots', content: 'noindex, nofollow' },
            { name: API_URL_META, content: getApiUrl() },
            { title: 'Administración Aluplast' }
        ],
        links: [{ rel: 'stylesheet', href: stylesUrl }]
    }),
    shellComponent: RootDocument,
    component: Pages,
    notFoundComponent: NotFoundPage
});

/** HTML document shell of the admin panel. */
function RootDocument({ children }: { readonly children: ReactNode }) {
    return (
        <html lang="es">
            <head>
                <HeadContent />
            </head>
            <body>
                {children}
                <Scripts />
            </body>
        </html>
    );
}

function Pages() {
    const { queryClient } = Route.useRouteContext();
    return (
        <QueryClientProvider client={queryClient}>
            <NotificationsProvider>
                <Outlet />
            </NotificationsProvider>
        </QueryClientProvider>
    );
}

function NotFoundPage() {
    return (
        <main className="flex flex-col items-center gap-4 px-6 py-24 text-center">
            <h1 className="font-semibold text-2xl">Página no encontrada</h1>
            <Link to="/" className="text-brand underline">
                Ir al inicio
            </Link>
        </main>
    );
}
