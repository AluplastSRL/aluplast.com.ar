import type { CurrentUserResponse } from '@repo/schemas';
import { BRANCH_KIND_LABELS } from '../../lib/labels.ts';
import { ContentListPage } from '../content/ContentListPage.tsx';
import type { ContentFilters } from '../content/content.api.ts';
import { oneGroup } from '../content/section-fields.tsx';
import { RowPicture } from '../media/ImageField.tsx';
import { branchSection } from './sections.ts';

/** Factory and showrooms, shared by both sites. */
export function BranchesPage({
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
            section={branchSection}
            user={user}
            filters={filters}
            onFilter={onFilter}
            toGroups={oneGroup('Sucursales')}
            picture={({ coverMediaId }) => <RowPicture id={coverMediaId} />}
            columns={[
                { header: 'Tipo', cell: ({ kind }) => BRANCH_KIND_LABELS[kind] },
                {
                    header: 'Localidad',
                    cell: ({ locality, province }) => `${locality}, ${province}`
                },
                { header: 'Dirección', cell: ({ address }) => address ?? 'Sin definir' }
            ]}
        />
    );
}
