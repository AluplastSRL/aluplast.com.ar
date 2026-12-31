import { createFileRoute, Link } from '@tanstack/react-router';
import { navigationFor } from '../../components/layout/navigation.ts';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { pageTitle } from '../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/')({
    head: () => pageTitle({ title: 'Inicio' }),
    component: HomePage
});

/** Entrance to the sections that the user can open. */
function HomePage() {
    const { user } = Route.useRouteContext();
    const sections = navigationFor({ user }).filter(({ to }) => to !== '/');
    return (
        <>
            <PageHeader title={`Hola, ${user.name}`} description="Administración de Aluplast" />
            {sections.length === 0 && (
                <p className="rounded-xl border border-line bg-white p-6 text-muted">
                    Todavía no hay secciones disponibles para su rol.
                </p>
            )}
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {sections.map(({ label, to, icon: Icon }) => (
                    <li key={to}>
                        <Link
                            to={to}
                            className="flex items-center gap-3 rounded-xl border border-line bg-white p-5 font-medium hover:border-brand"
                        >
                            <Icon aria-hidden size={20} className="text-brand" />
                            {label}
                        </Link>
                    </li>
                ))}
            </ul>
        </>
    );
}
