import type { CurrentUserResponse } from '@repo/schemas';
import { z } from 'zod';
import { LINE_TIER_LABELS } from '../../lib/labels.ts';
import { ContentListPage } from '../content/ContentListPage.tsx';
import { type ContentFilters, contentFilterFields } from '../content/content.api.ts';
import { oneGroup } from '../content/section-fields.tsx';
import { lineSection } from './sections.ts';

export const lineFiltersSchema = z.object(contentFilterFields);

/** Product lines, shared by both sites. */
export function LinesPage({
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
            section={lineSection}
            user={user}
            filters={filters}
            onFilter={onFilter}
            toGroups={oneGroup('Líneas')}
            columns={[
                {
                    header: 'Prestación',
                    cell: ({ tier }) => (tier === null ? 'Sin definir' : LINE_TIER_LABELS[tier])
                }
            ]}
        />
    );
}
