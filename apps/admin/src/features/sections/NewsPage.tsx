import { type CurrentUserResponse, NEWS_KINDS, newsKindSchema } from '@repo/schemas';
import { SelectField } from '../../components/ui/fields.tsx';
import { formatDay } from '../../lib/dates.ts';
import { NEWS_KIND_LABELS, SOCIAL_NETWORK_LABELS } from '../../lib/labels.ts';
import { ContentListPage } from '../content/ContentListPage.tsx';
import { SiteBadges } from '../content/site-controls.tsx';
import type { NewsFilters } from './filters.ts';
import { newsSection } from './sections.ts';

/** Own articles and posts of the social networks. They are sorted by date. */
export function NewsPage({
    user,
    filters,
    onFilter
}: {
    readonly user: CurrentUserResponse;
    readonly filters: NewsFilters;
    readonly onFilter: (changes: NewsFilters) => void;
}) {
    return (
        <ContentListPage
            section={newsSection}
            user={user}
            filters={filters}
            extra={{ site: filters.sitio, kind: filters.tipo }}
            onFilter={onFilter}
            site={{ value: filters.sitio, onChange: (sitio) => onFilter({ sitio }) }}
            extraFilters={
                <SelectField
                    label="Tipo"
                    value={filters.tipo ?? ''}
                    onChange={({ target }) =>
                        onFilter({ tipo: newsKindSchema.safeParse(target.value).data })
                    }
                >
                    <option value="">Todos</option>
                    {NEWS_KINDS.map((kind) => (
                        <option key={kind} value={kind}>
                            {NEWS_KIND_LABELS[kind]}
                        </option>
                    ))}
                </SelectField>
            }
            columns={[
                { header: 'Sitio', cell: ({ site }) => <SiteBadges sites={[site]} /> },
                {
                    header: 'Tipo',
                    cell: ({ kind, socialNetwork }) =>
                        socialNetwork === null
                            ? NEWS_KIND_LABELS[kind]
                            : SOCIAL_NETWORK_LABELS[socialNetwork]
                },
                {
                    header: 'Fecha',
                    cell: ({ publishedAt }) =>
                        publishedAt === null ? 'Sin fecha' : formatDay({ value: publishedAt })
                }
            ]}
        />
    );
}
