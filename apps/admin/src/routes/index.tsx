import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/')({ component: HomePage });

/** Provisional landing page: no authentication or permissions yet. */
function HomePage() {
    return (
        <main className="mx-auto flex max-w-2xl flex-col gap-4 p-6 text-neutral-900">
            <h1 className="font-semibold text-2xl">Administración Aluplast</h1>
            <p className="border border-neutral-400 border-dashed p-4 text-neutral-700">
                Panel provisorio de arranque técnico. Todavía no hay acceso de usuarios ni gestión
                de contenidos.
            </p>
        </main>
    );
}
