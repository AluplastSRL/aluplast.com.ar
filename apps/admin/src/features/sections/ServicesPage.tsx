import type { CurrentUserResponse } from '@repo/schemas';
import { ContentListPage } from '../content/ContentListPage.tsx';
import { siteGroups } from '../content/section-fields.tsx';
import { SiteBadges } from '../content/site-controls.tsx';
import { RowPicture } from '../media/ImageField.tsx';
import type { SiteFilters } from './filters.ts';
import { serviceSection } from './sections.ts';

/** Services of both sites. */
export function ServicesPage({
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
            section={serviceSection}
            user={user}
            filters={filters}
            extra={{ site: filters.sitio }}
            onFilter={onFilter}
            toGroups={siteGroups}
            site={{ value: filters.sitio, onChange: (sitio) => onFilter({ sitio }) }}
            picture={({ coverMediaId }) => <RowPicture id={coverMediaId} />}
            columns={[{ header: 'Sitio', cell: ({ site }) => <SiteBadges sites={[site]} /> }]}
        />
    );
}
