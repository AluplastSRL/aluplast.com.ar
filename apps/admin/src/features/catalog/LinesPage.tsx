import type { CurrentUserResponse } from '@repo/schemas';
import { LINE_TIER_LABELS } from '../../lib/labels.ts';
import { ContentListPage } from '../content/ContentListPage.tsx';
import { oneGroup } from '../content/section-fields.tsx';
import { SiteBadges } from '../content/site-controls.tsx';
import { RowPicture } from '../media/ImageField.tsx';
import type { CatalogFilters } from './filters.ts';
import { lineSection } from './sections.ts';

/** Product lines, shared by both sites. */
export function LinesPage({
    user,
    filters,
    onFilter
}: {
    readonly user: CurrentUserResponse;
    readonly filters: CatalogFilters;
    readonly onFilter: (changes: CatalogFilters) => void;
}) {
    return (
        <ContentListPage
            section={lineSection}
            user={user}
            filters={filters}
            extra={{ site: filters.sitio }}
            site={{ value: filters.sitio, onChange: (sitio) => onFilter({ sitio }) }}
            onFilter={onFilter}
            toGroups={oneGroup('Líneas')}
            picture={({ coverMediaId }) => <RowPicture id={coverMediaId} />}
            columns={[
                { header: 'Dónde se usa', cell: ({ sites }) => <SiteBadges sites={sites} /> },
                {
                    header: 'Prestación',
                    cell: ({ tier }) => (tier === null ? 'Sin definir' : LINE_TIER_LABELS[tier])
                }
            ]}
        />
    );
}
