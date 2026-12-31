import {
    FINISH_KIND_LABELS,
    FINISH_KINDS,
    type ProductAdminResponse,
    type ProductLine,
    type ProductLineInsert,
    productLineInsertSchema,
    variantsLosingFinishes
} from '@repo/schemas';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Controller } from 'react-hook-form';
import { Callout } from '../../components/ui/Badge.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { CheckboxField, FieldGroup, SelectField } from '../../components/ui/fields.tsx';
import { Actions, Card, ChoiceGrid, Form, Stack } from '../../components/ui/layout.tsx';
import { MarkdownField } from '../../components/ui/MarkdownField.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { ErrorMessage } from '../../components/ui/messages.tsx';
import { Hint } from '../../components/ui/text.tsx';
import { formResolver } from '../../lib/form-messages.ts';
import { PUBLICATION_STATUS_LABELS } from '../../lib/labels.ts';
import { finishSection, lineSection } from '../catalog/sections.ts';
import { DraftActions } from '../content/DraftActions.tsx';
import { useSaveForm } from '../content/use-save-form.ts';
import { PartsCard } from './PartsCard.tsx';
import {
    type FinishChoice,
    isForSites,
    lineName,
    readFinishes,
    toggleFinish,
    variantName,
    withExistingOwner
} from './product-parts.ts';
import { addPart, updatePart, useStoreProduct } from './products.api.ts';
import { useReportUnsaved } from './unsaved-parts.tsx';
import { usePartDraft } from './use-part-draft.ts';

interface TabProps {
    readonly product: ProductAdminResponse;
    readonly isReadOnly: boolean;
    readonly isPublic: boolean;
}

/** Lines in which the product is offered and the colors of each one. */
export function LinesTab(props: TabProps) {
    const { product, isReadOnly } = props;
    const lines = useQuery(lineSection.api.allQuery());
    return (
        <Stack>
            <ErrorMessage error={lines.error} />
            <PartsCard
                product={product}
                part="lines"
                isReadOnly={isReadOnly}
                rows={product.lines.map(({ id, lineId, description }) => ({
                    id,
                    label: lineName({ lines: lines.data, lineId }),
                    detail: description === null ? undefined : 'Con descripción propia'
                }))}
                canAdd={lines.data?.some(
                    (row) =>
                        isForSites({ row, product }) &&
                        !product.lines.some(({ lineId }) => lineId === row.id)
                )}
                texts={{
                    title: 'Líneas',
                    hint: 'Líneas en las que se ofrece este producto. Cada cambio se guarda en el momento.',
                    empty: 'No se ofrece por líneas.',
                    add: 'Agregar una línea',
                    one: 'la línea',
                    removing:
                        'También se quitan del producto las fotos y los colores de esa línea. No se puede deshacer.',
                    removeConflict:
                        'Hay variantes que usan esta línea. Cámbielas o quítelas primero.'
                }}
                renderForm={({ partId, onClose }) => (
                    <LineDialog
                        product={product}
                        line={product.lines.find(({ id }) => id === partId) ?? null}
                        onClose={onClose}
                    />
                )}
            />
            <FinishesCard {...props} />
        </Stack>
    );
}

const resolver = formResolver({ schema: productLineInsertSchema });

function LineDialog({
    product,
    line,
    onClose
}: {
    readonly product: ProductAdminResponse;
    readonly line: ProductLine | null;
    readonly onClose: () => void;
}) {
    const { id } = product;
    const store = useStoreProduct();
    const lines = useQuery(lineSection.api.allQuery());
    const used = product.lines.map(({ lineId }) => lineId);
    const { form, submit, isSaving, error } = useSaveForm<
        ProductLine | ProductAdminResponse,
        ProductLineInsert
    >({
        row: line,
        resolver,
        toValues: (row) => ({
            lineId: row !== null && 'lineId' in row ? row.lineId : '',
            description: row?.description ?? null
        }),
        fields: ['lineId', 'description'],
        onCreate: (values) => addPart({ id, part: 'lines', values }),
        onUpdate: (values) => updatePart({ id, part: 'lines', partId: line?.id ?? '', values }),
        onSaved: (saved) => {
            // Without changes, the form answers the same line.
            if ('lines' in saved) store(saved);
            onClose();
        }
    });
    const { isDirty } = form.formState;
    useReportUnsaved({ part: 'lineas-ventana', isDirty });
    return (
        <Modal
            title={line === null ? 'Agregar una línea' : 'Editar la línea'}
            isLocked={isSaving}
            keepsOpenOutside
            hasChanges={isDirty}
            onClose={onClose}
        >
            <Form isDisabled={isSaving} onSubmit={submit}>
                <Stack>
                    <SelectField
                        label="Línea"
                        disabled={line !== null}
                        error={form.formState.errors.lineId?.message}
                        {...form.register('lineId')}
                    >
                        {line === null ? (
                            <option value="">Elija una línea</option>
                        ) : (
                            <option value={line.lineId}>
                                {lineName({ lines: lines.data, lineId: line.lineId })}
                            </option>
                        )}
                        {line === null &&
                            lines.data
                                ?.filter(
                                    (row) => !used.includes(row.id) && isForSites({ row, product })
                                )
                                .map((row) => (
                                    <option key={row.id} value={row.id}>
                                        {row.name}
                                    </option>
                                ))}
                    </SelectField>
                    <Controller
                        control={form.control}
                        name="description"
                        render={({ field, fieldState }) => (
                            <MarkdownField
                                label="Descripción en esta línea"
                                value={field.value ?? null}
                                error={fieldState.error?.message}
                                isDisabled={isSaving}
                                onChange={field.onChange}
                            />
                        )}
                    />
                    <ErrorMessage
                        error={error}
                        overrides={{ conflict: 'El producto ya tiene esa línea.' }}
                    />
                    <Actions>
                        <Button type="submit" isBusy={isSaving}>
                            Guardar
                        </Button>
                    </Actions>
                </Stack>
            </Form>
        </Modal>
    );
}

/** Colors and fabrics, in every line or only in some. */
function FinishesCard({ product, isReadOnly, isPublic }: TabProps) {
    const all = useQuery(finishSection.api.allQuery());
    const lines = useQuery(lineSection.api.allQuery());
    const draft = usePartDraft<FinishChoice>({
        product,
        part: 'finishes',
        unsavedName: 'lineas-colores',
        isReadOnly,
        read: readFinishes,
        prune: withExistingOwner,
        saved: 'Se guardaron los colores del producto.'
    });
    const [chosenLine, setChosenLine] = useState('');
    // The line can be removed while it is chosen.
    const scope = product.lines.find(({ id }) => id === chosenLine)?.id ?? null;
    const has = (finishId: string, productLineId: string | null) =>
        draft.items.some(
            (item) => item.finishId === finishId && item.productLineId === productLineId
        );
    const known = all.data ?? [];
    const saved = readFinishes(product);
    // With the saved ones, so what was just unticked can be ticked again.
    const lost = [...new Set([...saved, ...draft.items].map(({ finishId }) => finishId))].filter(
        (finishId) => all.data !== undefined && !known.some(({ id }) => id === finishId)
    );
    const affected = variantsLosingFinishes({
        variants: product.variants,
        before: saved,
        after: draft.items
    });
    // What was already offered stays in sight, even if it is not used in these sites any more.
    const isChosen = (id: string): boolean =>
        [...saved, ...draft.items].some(({ finishId }) => finishId === id);
    const isDisabled = isReadOnly || draft.isSaving;
    const toChoice = ({
        id,
        label,
        hint
    }: {
        readonly id: string;
        readonly label: string;
        readonly hint?: string;
    }) => {
        const isInAll = scope !== null && has(id, null);
        return (
            <CheckboxField
                key={id}
                label={label}
                hint={isInAll ? 'Está en todas las líneas.' : hint}
                disabled={isDisabled || isInAll}
                checked={isInAll || has(id, scope)}
                onChange={({ target }) =>
                    draft.change((finishes) =>
                        toggleFinish({
                            finishes,
                            choice: { finishId: id, productLineId: scope },
                            isOffered: target.checked
                        })
                    )
                }
            />
        );
    };
    return (
        <Card title="Colores y telas">
            <Stack>
                <Hint>
                    Marque los que se ofrecen en este producto. Una variante nueva solo puede elegir
                    entre los marcados. Se muestran los que se usan en los sitios del producto.
                </Hint>
                {product.lines.length > 0 && (
                    <SelectField
                        label="Dónde se ofrecen"
                        value={scope ?? ''}
                        onChange={({ target }) => setChosenLine(target.value)}
                    >
                        <option value="">En todas las líneas</option>
                        {product.lines.map(({ id, lineId }) => (
                            <option key={id} value={id}>
                                {`Solo en ${lineName({ lines: lines.data, lineId })}`}
                            </option>
                        ))}
                    </SelectField>
                )}
                <ErrorMessage error={all.error} />
                {all.data?.length === 0 && (
                    <Hint>Todavía no hay colores ni telas. Se crean en Colores y telas.</Hint>
                )}
                {FINISH_KINDS.map((kind) => {
                    const rows = known.filter(
                        (row) =>
                            row.kind === kind && (isForSites({ row, product }) || isChosen(row.id))
                    );
                    if (rows.length === 0) return null;
                    return (
                        <FieldGroup key={kind} label={FINISH_KIND_LABELS[kind]}>
                            <ChoiceGrid>
                                {rows.map(({ id, name, series, status }) =>
                                    toChoice({
                                        id,
                                        label: series === null ? name : `${name} (${series})`,
                                        hint:
                                            status === 'published'
                                                ? undefined
                                                : `${PUBLICATION_STATUS_LABELS[status]}: no se ve en los sitios.`
                                    })
                                )}
                            </ChoiceGrid>
                        </FieldGroup>
                    );
                })}
                {lost.length > 0 && (
                    <FieldGroup
                        label="En la papelera"
                        hint="Si los desmarca y guarda, no se pueden volver a marcar."
                    >
                        <ChoiceGrid>
                            {lost.map((id, index) =>
                                toChoice({ id, label: `Terminación eliminada ${index + 1}` })
                            )}
                        </ChoiceGrid>
                    </FieldGroup>
                )}
                {affected.length > 0 && (
                    <Callout tone="warning" role="status">
                        {`Hay variantes que usan colores que desmarcó. Vuelva a marcarlos, o cambie antes estas variantes: ${affected
                            .map((variant) =>
                                variantName({
                                    variant,
                                    product,
                                    lines: lines.data,
                                    finishes: all.data
                                })
                            )
                            .join('; ')}.`}
                    </Callout>
                )}
                {!isReadOnly && (
                    <DraftActions
                        draft={draft}
                        isPublic={isPublic}
                        isBlocked={affected.length > 0}
                    />
                )}
            </Stack>
        </Card>
    );
}
