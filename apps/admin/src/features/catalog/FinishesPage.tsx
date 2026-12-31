import {
    type CurrentUserResponse,
    FINISH_KIND_LABELS,
    FINISH_KINDS,
    finishKindSchema
} from '@repo/schemas';
import { z } from 'zod';
import { SelectField } from '../../components/ui/fields.tsx';
import { ColorSample } from '../../components/ui/media.tsx';
import { ContentListPage } from '../content/ContentListPage.tsx';
import { contentFilterFields } from '../content/content.api.ts';
import { MediaThumbnail } from '../media/ImageField.tsx';
import { finishSection } from './sections.ts';

export const finishFiltersSchema = z.object({
    ...contentFilterFields,
    tipo: finishKindSchema.optional().catch(undefined)
});
export type FinishFilters = z.infer<typeof finishFiltersSchema>;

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
            extra={{ kind: filters.tipo }}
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
            columns={[
                {
                    header: 'Muestra',
                    cell: ({ swatchMediaId, colorHex }) => {
                        if (swatchMediaId !== null) return <MediaThumbnail id={swatchMediaId} />;
                        return colorHex === null ? 'Sin muestra' : <ColorSample color={colorHex} />;
                    }
                },
                { header: 'Tipo', cell: ({ kind }) => FINISH_KIND_LABELS[kind] },
                { header: 'Serie', cell: ({ series }) => series ?? 'Sin definir' }
            ]}
        />
    );
}
