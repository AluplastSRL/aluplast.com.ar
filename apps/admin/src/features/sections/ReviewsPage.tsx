import type { CurrentUserResponse } from '@repo/schemas';
import { useQuery } from '@tanstack/react-query';
import { REVIEW_SOURCE_LABELS } from '../../lib/labels.ts';
import { ContentListPage } from '../content/ContentListPage.tsx';
import type { ContentFilters } from '../content/content.api.ts';
import { oneGroup } from '../content/section-fields.tsx';
import { unknownBranch } from './page-texts.ts';
import { branchSection, reviewSection } from './sections.ts';

/** Opinions of the customers, shared by both sites. */
export function ReviewsPage({
    user,
    filters,
    onFilter
}: {
    readonly user: CurrentUserResponse;
    readonly filters: ContentFilters;
    readonly onFilter: (changes: ContentFilters) => void;
}) {
    const branches = useQuery(branchSection.api.allQuery());
    return (
        <ContentListPage
            section={reviewSection}
            user={user}
            filters={filters}
            onFilter={onFilter}
            toGroups={oneGroup('Reseñas')}
            columns={[
                { header: 'Puntaje', kind: 'number', cell: ({ rating }) => `${rating} de 5` },
                { header: 'Origen', cell: ({ source }) => REVIEW_SOURCE_LABELS[source] },
                {
                    header: 'Sucursal',
                    cell: ({ branchId }) =>
                        branchId === null
                            ? 'Ninguna'
                            : (branches.data?.find((row) => row.id === branchId)?.name ??
                              unknownBranch(branches))
                }
            ]}
        />
    );
}
