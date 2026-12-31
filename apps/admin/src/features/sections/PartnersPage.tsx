import type { CurrentUserResponse } from '@repo/schemas';
import { ContentListPage } from '../content/ContentListPage.tsx';
import type { ContentFilters } from '../content/content.api.ts';
import type { OrderGroup } from '../content/OrderDialog.tsx';
import { MediaThumbnail } from '../media/ImageField.tsx';
import { type PartnerRow, partnerSection } from './sections.ts';

/** Many have only a logo, so it is shown, and a number tells them apart when it is read. */
const toGroups = (rows: readonly PartnerRow[]): readonly OrderGroup[] => [
    {
        id: 'all',
        label: 'Empresas',
        items: rows.map(({ id, company, name, logoMediaId }, index) => ({
            id,
            label: company ?? `${name} (${index + 1})`,
            picture: <MediaThumbnail id={logoMediaId} />
        }))
    }
];

/** Companies that trust Aluplast, shared by both sites. */
export function PartnersPage({
    user,
    filters,
    onFilter
}: {
    readonly user: CurrentUserResponse;
    readonly filters: ContentFilters;
    readonly onFilter: (changes: ContentFilters) => void;
}) {
    return (
        <ContentListPage
            section={partnerSection}
            user={user}
            filters={filters}
            onFilter={onFilter}
            toGroups={toGroups}
            columns={[
                {
                    header: 'Logo',
                    cell: ({ logoMediaId }) => <MediaThumbnail id={logoMediaId} />
                },
                { header: 'Sitio web', cell: ({ websiteUrl }) => websiteUrl ?? 'Sin definir' }
            ]}
        />
    );
}
