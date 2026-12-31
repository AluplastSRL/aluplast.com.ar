import { createFileRoute, Outlet } from '@tanstack/react-router';

/** Pages that work without a session. */
export const Route = createFileRoute('/_acceso')({ ssr: false, component: Outlet });
