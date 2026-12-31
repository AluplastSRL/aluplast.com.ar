import {
    type CurrentUserResponse,
    FINISH_KIND_LABELS,
    FINISH_KINDS,
    finishKindSchema
} from '@repo/schemas';
import { SelectField } from '../../components/ui/fields.tsx';
import { ColorSample } from '../../components/ui/media.tsx';
import { ContentListPage } from '../content/ContentListPage.tsx';
import { SiteBadges } from '../content/site-controls.tsx';
import { RowPicture } from '../media/ImageField.tsx';
import type { FinishFilters } from './filters.ts';
import { finishSection } from './sections.ts';

/** Structure colors and fabrics of the whole catalog. */
export function FinishesPage({
    user,
    filters,
    onFilter
}: {
    readonly user: CurrentUserResponse;
    readonly filters: FinishFilters;
    readonly onFilter: (changes: FinishFilters) => void;
}) {
    return (
        <ContentListPage
            section={finishSection}
            user={user}
            filters={filters}
            extra={{ kind: filters.tipo, site: filters.sitio }}
            site={{ value: filters.sitio, onChange: (sitio) => onFilter({ sitio }) }}
            onFilter={onFilter}
            toGroups={(rows) =>
                FINISH_KINDS.map((kind) => ({
                    id: kind,
                    label: FINISH_KIND_LABELS[kind],
                    items: rows
                        .filter((row) => row.kind === kind)
                        .map(({ id, name }) => ({ id, label: name }))
                }))
            }
            extraFilters={
                <SelectField
                    label="Tipo"
                    value={filters.tipo ?? ''}
                    onChange={({ target }) =>
                        onFilter({ tipo: finishKindSchema.safeParse(target.value).data })
                    }
                >
                    <option value="">Todos</option>
                    {FINISH_KINDS.map((kind) => (
                        <option key={kind} value={kind}>
                            {FINISH_KIND_LABELS[kind]}
                        </option>
                    ))}
                </SelectField>
            }
            picture={({ swatchMediaId, colorHex }) =>
                swatchMediaId === null && colorHex !== null ? (
                    <ColorSample color={colorHex} />
                ) : (
                    <RowPicture id={swatchMediaId} />
                )
            }
            columns={[
                { header: 'Dónde se usa', cell: ({ sites }) => <SiteBadges sites={sites} /> },
                { header: 'Tipo', cell: ({ kind }) => FINISH_KIND_LABELS[kind] },
                { header: 'Serie', cell: ({ series }) => series ?? 'Sin definir' }
            ]}
        />
    );
}
