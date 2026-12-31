import {
    ATTRIBUTE_TYPES,
    type AttributeAdminResponse,
    type AttributeInsert,
    attributeInsertSchema,
    type CurrentUserResponse
} from '@repo/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { Controller } from 'react-hook-form';
import { Button } from '../../components/ui/Button.tsx';
import { CheckboxField, SelectField, TextField } from '../../components/ui/fields.tsx';
import { Actions, Card, Form, Row, Stack } from '../../components/ui/layout.tsx';
import { ConfirmDialog } from '../../components/ui/Modal.tsx';
import {
    ErrorMessage,
    ErrorState,
    LoadingState,
    useNotify
} from '../../components/ui/messages.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { TextLink } from '../../components/ui/text.tsx';
import { UnsavedChanges } from '../../components/ui/UnsavedChanges.tsx';
import { formResolver } from '../../lib/form-messages.ts';
import { ATTRIBUTE_TYPE_LABELS } from '../../lib/labels.ts';
import { NameFields, OPTIONAL_TEXT } from '../content/form-controls.tsx';
import { useSaveForm } from '../content/use-save-form.ts';
import { AttributeOptions } from './AttributeOptions.tsx';
import {
    ATTRIBUTES_KEY,
    attributeQuery,
    createAttribute,
    deleteAttribute,
    updateAttribute
} from './attributes.api.ts';

const resolver = formResolver({ schema: attributeInsertSchema });
const back = <TextLink to="/catalogo/atributos/">Volver a atributos</TextLink>;

const toValues = (row: AttributeAdminResponse | null): AttributeInsert => ({
    key: row?.key ?? '',
    name: row?.name ?? '',
    type: row?.type ?? 'option',
    unit: row?.unit ?? null,
    isFilterable: row?.isFilterable ?? true
});

/** Creates or edits an attribute. `id` is `null` for a new one. */
export function AttributePage({
    id,
    user
}: {
    readonly id: string | null;
    readonly user: CurrentUserResponse;
}) {
    const { data, error, isLoading, refetch } = useQuery({
        ...attributeQuery({ id: id ?? '' }),
        enabled: id !== null
    });
    if (id === null) return <AttributeForm row={null} user={user} />;
    if (data !== undefined) return <AttributeForm row={data} user={user} />;
    return (
        <>
            <PageHeader title="Atributo" back={back} />
            {isLoading ? (
                <LoadingState />
            ) : (
                <ErrorState
                    error={error}
                    overrides={{
                        not_found: 'No existe. Es posible que lo hayan borrado.',
                        validation_failed: 'La dirección de esta página no es válida.'
                    }}
                    onRetry={() => void refetch()}
                />
            )}
        </>
    );
}

function AttributeForm({
    row,
    user
}: {
    readonly row: AttributeAdminResponse | null;
    readonly user: CurrentUserResponse;
}) {
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const notify = useNotify();
    const { form, submit, isSaving, error } = useSaveForm<AttributeAdminResponse, AttributeInsert>({
        row,
        resolver,
        toValues,
        fields: ['key', 'name', 'type', 'unit'],
        onCreate: createAttribute,
        onUpdate: (values) => updateAttribute({ id: row?.id ?? '', values }),
        onSaved: (saved) => {
            queryClient.setQueryData(attributeQuery({ id: saved.id }).queryKey, saved);
            void queryClient.invalidateQueries({ queryKey: ATTRIBUTES_KEY });
            notify(`Se guardó el atributo «${saved.name}».`);
            if (row === null) {
                void navigate({
                    to: '/catalogo/atributos/$id/',
                    params: { id: saved.id },
                    replace: true,
                    ignoreBlocker: true
                });
            }
        }
    });
    const { errors, isDirty } = form.formState;
    const type = form.watch('type');
    const isReadOnly = !user.permissions.includes('catalog:write');
    const canDelete = user.permissions.includes('catalog:restore');
    return (
        <>
            <PageHeader title={row?.name ?? 'Nuevo atributo'} back={back} />
            <Stack>
                <Card title="Datos">
                    <Form isDisabled={isReadOnly || isSaving} onSubmit={submit}>
                        <Stack>
                            <NameFields
                                form={form}
                                name="name"
                                slug="key"
                                isNew={row === null}
                                slugLabel="Nombre en la dirección"
                                slugHint="Identifica el filtro en la dirección. Si lo cambia, los enlaces compartidos con ese filtro dejan de funcionar."
                            />
                            <Controller
                                control={form.control}
                                name="type"
                                render={({ field, fieldState }) => (
                                    <SelectField
                                        label="Tipo"
                                        hint={
                                            row === null
                                                ? 'No se puede cambiar después.'
                                                : 'No se puede cambiar.'
                                        }
                                        disabled={row !== null}
                                        error={fieldState.error?.message}
                                        ref={field.ref}
                                        value={field.value}
                                        onChange={(event) => {
                                            field.onChange(event);
                                            // Only a number has a unit, and its field goes away.
                                            form.setValue('unit', null, { shouldDirty: true });
                                        }}
                                    >
                                        {ATTRIBUTE_TYPES.map((value) => (
                                            <option key={value} value={value}>
                                                {ATTRIBUTE_TYPE_LABELS[value]}
                                            </option>
                                        ))}
                                    </SelectField>
                                )}
                            />
                            {type === 'number' && (
                                <TextField
                                    label="Unidad"
                                    hint="Opcional, por ejemplo cm."
                                    error={errors.unit?.message}
                                    {...form.register('unit', OPTIONAL_TEXT)}
                                />
                            )}
                            <CheckboxField
                                label="Usar como filtro"
                                hint="Los visitantes pueden buscar productos por este dato."
                                {...form.register('isFilterable')}
                            />
                            <ErrorMessage
                                error={error}
                                overrides={{
                                    conflict: 'Ya hay otro atributo con ese nombre en la dirección.'
                                }}
                            />
                            {!isReadOnly && (
                                <Actions>
                                    <Button
                                        type="submit"
                                        isBusy={isSaving}
                                        disabled={row !== null && !isDirty}
                                    >
                                        Guardar
                                    </Button>
                                </Actions>
                            )}
                        </Stack>
                        <UnsavedChanges isDirty={isDirty && !isReadOnly} />
                    </Form>
                </Card>
                {row !== null && row.type === 'option' && (
                    <AttributeOptions
                        attribute={row}
                        isReadOnly={isReadOnly}
                        canDelete={canDelete}
                    />
                )}
                {row !== null && canDelete && <DeleteAttribute row={row} isDirty={isDirty} />}
            </Stack>
        </>
    );
}

function DeleteAttribute({
    row,
    isDirty
}: {
    readonly row: AttributeAdminResponse;
    readonly isDirty: boolean;
}) {
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const notify = useNotify();
    const [isAsking, setIsAsking] = useState(false);
    const remove = useMutation({
        mutationFn: () => deleteAttribute({ id: row.id }),
        onSuccess: async () => {
            notify(`Se borró el atributo «${row.name}».`);
            await navigate({ to: '/catalogo/atributos/', ignoreBlocker: true });
            void queryClient.invalidateQueries({ queryKey: ATTRIBUTES_KEY });
        }
    });
    return (
        <Card title="Acciones">
            <Row>
                <Button
                    variant="danger"
                    disabled={isDirty}
                    onClick={() => {
                        remove.reset();
                        setIsAsking(true);
                    }}
                >
                    Borrar definitivamente
                </Button>
            </Row>
            {isAsking && (
                <ConfirmDialog
                    title={`¿Borrar el atributo «${row.name}»?`}
                    description="Se borran también sus opciones, y deja de ser un filtro de las categorías. No se puede deshacer."
                    confirmLabel="Borrar definitivamente"
                    isDangerous
                    isBusy={remove.isPending}
                    error={remove.error}
                    errorOverrides={{ conflict: 'No se puede borrar porque un producto lo usa.' }}
                    onConfirm={() => remove.mutate()}
                    onClose={() => setIsAsking(false)}
                />
            )}
        </Card>
    );
}
