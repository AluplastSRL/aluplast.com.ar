import { type CurrentUserResponse, SITE_LABELS } from '@repo/schemas';
import { ContentListPage } from '../content/ContentListPage.tsx';
import { SiteFilter, siteGroups } from '../content/section-fields.tsx';
import { MediaThumbnail } from '../media/ImageField.tsx';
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
            extraFilters={
                <SiteFilter value={filters.sitio} onChange={(sitio) => onFilter({ sitio })} />
            }
            columns={[
                {
                    header: 'Foto',
                    cell: ({ coverMediaId }) =>
                        coverMediaId === null ? 'Sin foto' : <MediaThumbnail id={coverMediaId} />
                },
                { header: 'Sitio', cell: ({ site }) => SITE_LABELS[site] }
            ]}
        />
    );
}
