import { createFileRoute } from '@tanstack/react-router';
import { navigationFor } from '../../components/layout/navigation.ts';
import { Card, CardGrid } from '../../components/ui/layout.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { CardLink } from '../../components/ui/text.tsx';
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
                <Card>Todavía no hay secciones disponibles para su rol.</Card>
            )}
            <CardGrid>
                {sections.map(({ label, to, icon }) => (
                    <li key={to}>
                        <CardLink to={to} icon={icon}>
                            {label}
                        </CardLink>
                    </li>
                ))}
            </CardGrid>
        </>
    );
}
