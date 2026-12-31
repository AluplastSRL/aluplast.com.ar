import { type CurrentUserResponse, SITE_LABELS } from '@repo/schemas';
import { ContentListPage } from '../content/ContentListPage.tsx';
import { SiteFilter, siteGroups } from '../content/section-fields.tsx';
import type { SiteFilters } from './filters.ts';
import { projectSection } from './sections.ts';

/** Finished works of both sites. */
export function ProjectsPage({
    user,
    filters,
    onFilter
}: {
    readonly user: CurrentUserResponse;
    readonly filters: SiteFilters;
    readonly onFilter: (changes: SiteFilters) => void;
}) {
    return (
        <ContentListPage
            section={projectSection}
            user={user}
            filters={filters}
            extra={{ site: filters.sitio }}
            onFilter={onFilter}
            toGroups={siteGroups}
            extraFilters={
                <SiteFilter value={filters.sitio} onChange={(sitio) => onFilter({ sitio })} />
            }
            columns={[
                { header: 'Sitio', cell: ({ site }) => SITE_LABELS[site] },
                { header: 'Lugar', cell: ({ location }) => location ?? 'Sin definir' },
                { header: 'En la portada', cell: ({ isFeatured }) => (isFeatured ? 'Sí' : 'No') }
            ]}
        />
    );
}
