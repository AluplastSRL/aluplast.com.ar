import type { AttributeAdminResponse } from '@repo/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, IconButton } from '../../components/ui/Button.tsx';
import { SelectField } from '../../components/ui/fields.tsx';
import { Actions, Card, Form, Stack } from '../../components/ui/layout.tsx';
import {
    ErrorMessage,
    ErrorState,
    LoadingState,
    useNotify
} from '../../components/ui/messages.tsx';
import { SortableList } from '../../components/ui/SortableList.tsx';
import { Hint } from '../../components/ui/text.tsx';
import { UnsavedChanges } from '../../components/ui/UnsavedChanges.tsx';
import {
    attributesQuery,
    categoryAttributesQuery,
    replaceCategoryAttributes
} from './attributes.api.ts';

const MAX_FILTERS = 30;

/** Filters that the site offers inside a category. They are saved apart from its data. */
export function CategoryFiltersCard({
    id,
    isReadOnly,
    onDirty
}: {
    readonly id: string;
    readonly isReadOnly: boolean;
    readonly onDirty: (isDirty: boolean) => void;
}) {
    const attributes = useQuery(attributesQuery);
    const saved = useQuery(categoryAttributesQuery({ id }));
    const error = attributes.error ?? saved.error;
    return (
        <Card title="Filtros">
            {attributes.data !== undefined && saved.data !== undefined ? (
                <FiltersForm
                    id={id}
                    attributes={attributes.data}
                    saved={saved.data}
                    isReadOnly={isReadOnly}
                    onDirty={onDirty}
                />
            ) : error === null ? (
                <LoadingState />
            ) : (
                <ErrorState
                    error={error}
                    onRetry={() => {
                        void attributes.refetch();
                        void saved.refetch();
                    }}
                />
            )}
        </Card>
    );
}

function FiltersForm({
    id,
    attributes,
    saved,
    isReadOnly,
    onDirty
}: {
    readonly id: string;
    readonly attributes: readonly AttributeAdminResponse[];
    readonly saved: readonly string[];
    readonly isReadOnly: boolean;
    readonly onDirty: (isDirty: boolean) => void;
}) {
    const queryClient = useQueryClient();
    const notify = useNotify();
    // `null` until somebody changes the list, so it follows what is saved.
    const [draft, setDraft] = useState<readonly string[] | null>(null);
    const chosen = draft ?? saved;
    const save = useMutation({
        mutationFn: () => replaceCategoryAttributes({ id, attributeIds: chosen }),
        onSuccess: (attributeIds) => {
            queryClient.setQueryData(categoryAttributesQuery({ id }).queryKey, attributeIds);
            setDraft(null);
            notify('Se guardaron los filtros de la categoría.');
        }
    });
    const isDirty = !isReadOnly && draft !== null && draft.join() !== saved.join();
    useEffect(() => onDirty(isDirty), [isDirty, onDirty]);
    const available = attributes.filter(
        (attribute) => attribute.isFilterable && !chosen.includes(attribute.id)
    );
    const items = chosen.flatMap((attributeId) => {
        const attribute = attributes.find((row) => row.id === attributeId);
        if (attribute === undefined) return [];
        return [
            {
                id: attributeId,
                label: attribute.name,
                actions: isReadOnly ? undefined : (
                    <IconButton
                        label={`Quitar ${attribute.name}`}
                        icon={Trash2}
                        onClick={() => setDraft(chosen.filter((value) => value !== attributeId))}
                    />
                )
            }
        ];
    });
    return (
        <Form isDisabled={save.isPending} onSubmit={() => save.mutate()}>
            <Stack>
                <Hint>
                    Son los filtros que el sitio ofrece dentro de esta categoría, en este orden. Sin
                    ninguno, usa los de la categoría que la contiene o, si tampoco tiene, todos.
                </Hint>
                {items.length === 0 ? (
                    <Hint>No tiene filtros propios.</Hint>
                ) : (
                    <SortableList
                        label="Filtros de la categoría"
                        items={items}
                        isDisabled={isReadOnly || save.isPending}
                        onSort={setDraft}
                    />
                )}
                {!isReadOnly && (
                    <>
                        <SelectField
                            label="Agregar un filtro"
                            hint={
                                available.length === 0
                                    ? 'No quedan atributos para agregar. Se crean en Atributos y tienen que estar marcados como filtro.'
                                    : undefined
                            }
                            disabled={available.length === 0 || chosen.length >= MAX_FILTERS}
                            value=""
                            onChange={({ target }) => {
                                if (target.value !== '') setDraft([...chosen, target.value]);
                            }}
                        >
                            <option value="">Elija un atributo</option>
                            {available.map(({ id: attributeId, name }) => (
                                <option key={attributeId} value={attributeId}>
                                    {name}
                                </option>
                            ))}
                        </SelectField>
                        <ErrorMessage error={save.error} />
                        <Actions>
                            <Button type="submit" disabled={!isDirty} isBusy={save.isPending}>
                                Guardar los filtros
                            </Button>
                        </Actions>
                    </>
                )}
            </Stack>
            <UnsavedChanges isDirty={isDirty} />
        </Form>
    );
}
