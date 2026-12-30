import { createRouter } from '@tanstack/react-router';
import { routeTree } from './routeTree.gen';

/** Router factory required by TanStack Start. */
export function getRouter() {
    return createRouter({ routeTree, scrollRestoration: true });
}
