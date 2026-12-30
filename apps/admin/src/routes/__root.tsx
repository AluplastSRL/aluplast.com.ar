import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router';
import stylesUrl from '../styles.css?url';

export const Route = createRootRoute({
    head: () => ({
        meta: [
            { charSet: 'utf-8' },
            { name: 'viewport', content: 'width=device-width, initial-scale=1' },
            { name: 'robots', content: 'noindex, nofollow' },
            { title: 'Administración Aluplast' }
        ],
        links: [{ rel: 'stylesheet', href: stylesUrl }]
    }),
    component: RootDocument,
    notFoundComponent: () => <p>Página no encontrada.</p>
});

/** HTML document shell of the admin panel. */
function RootDocument() {
    return (
        <html lang="es">
            <head>
                <HeadContent />
            </head>
            <body>
                <Outlet />
                <Scripts />
            </body>
        </html>
    );
}
