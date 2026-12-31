import { type CurrentUserResponse, NEWS_KINDS, newsKindSchema, SITE_LABELS } from '@repo/schemas';
import { SelectField } from '../../components/ui/fields.tsx';
import { formatDay } from '../../lib/dates.ts';
import { NEWS_KIND_LABELS } from '../../lib/labels.ts';
import { ContentListPage } from '../content/ContentListPage.tsx';
import { SiteFilter } from '../content/section-fields.tsx';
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
            extraFilters={
                <>
                    <SiteFilter value={filters.sitio} onChange={(sitio) => onFilter({ sitio })} />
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
                </>
            }
            columns={[
                { header: 'Sitio', cell: ({ site }) => SITE_LABELS[site] },
                { header: 'Tipo', cell: ({ kind }) => NEWS_KIND_LABELS[kind] },
                {
                    header: 'Fecha',
                    cell: ({ publishedAt }) =>
                        publishedAt === null ? 'Sin fecha' : formatDay({ value: publishedAt })
                }
            ]}
        />
    );
}
