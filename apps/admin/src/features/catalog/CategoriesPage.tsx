import { type CurrentUserResponse, SITE_LABELS, siteSchema } from '@repo/schemas';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { ContentListPage } from '../content/ContentListPage.tsx';
import { contentFilterFields } from '../content/content.api.ts';
import { SiteFilter } from '../content/section-fields.tsx';
import { categoryGroups } from './category-groups.ts';
import { categorySection } from './sections.ts';

export const categoryFiltersSchema = z.object({
    ...contentFilterFields,
    sitio: siteSchema.optional().catch(undefined)
});
export type CategoryFilters = z.infer<typeof categoryFiltersSchema>;

/** Categories of both sites, each one followed by the ones inside it. */
export function CategoriesPage({
    user,
    filters,
    onFilter
}: {
    readonly user: CurrentUserResponse;
    readonly filters: CategoryFilters;
    readonly onFilter: (changes: CategoryFilters) => void;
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
            extraFilters={
                <SiteFilter value={filters.sitio} onChange={(sitio) => onFilter({ sitio })} />
            }
            columns={[
                { header: 'Sitio', cell: ({ site }) => SITE_LABELS[site] },
                {
                    header: 'Dentro de',
                    cell: ({ parentId }) => (parentId === null ? 'Primer nivel' : nameOf(parentId))
                },
                { header: 'En la portada', cell: ({ isFeatured }) => (isFeatured ? 'Sí' : 'No') }
            ]}
        />
    );
}
