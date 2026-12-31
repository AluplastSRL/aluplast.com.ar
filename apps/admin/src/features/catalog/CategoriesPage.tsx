import type { CurrentUserResponse } from '@repo/schemas';
import { useQuery } from '@tanstack/react-query';
import { ContentListPage } from '../content/ContentListPage.tsx';
import { SiteBadges } from '../content/site-controls.tsx';
import { RowPicture } from '../media/ImageField.tsx';
import { categoryGroups } from './category-groups.ts';
import type { CatalogFilters } from './filters.ts';
import { categorySection } from './sections.ts';

/** Categories of both sites, each one followed by the ones inside it. */
export function CategoriesPage({
    user,
    filters,
    onFilter
}: {
    readonly user: CurrentUserResponse;
    readonly filters: CatalogFilters;
    readonly onFilter: (changes: CatalogFilters) => void;
}) {
    const all = useQuery(categorySection.api.allQuery());
    const nameOf = (id: string) => all.data?.find((row) => row.id === id)?.name ?? null;
    return (
        <ContentListPage
            section={categorySection}
            user={user}
            filters={filters}
            extra={{ site: filters.sitio }}
            onFilter={onFilter}
            toGroups={categoryGroups}
            site={{ value: filters.sitio, onChange: (sitio) => onFilter({ sitio }) }}
            picture={({ coverMediaId }) => <RowPicture id={coverMediaId} />}
            columns={[
                { header: 'Sitio', cell: ({ site }) => <SiteBadges sites={[site]} /> },
                {
                    header: 'Dentro de',
                    cell: ({ parentId }) => (parentId === null ? 'Primer nivel' : nameOf(parentId))
                },
                { header: 'En la portada', cell: ({ isFeatured }) => (isFeatured ? 'Sí' : 'No') }
            ]}
        />
    );
}
