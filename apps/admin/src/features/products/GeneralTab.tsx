import {
    type Feature,
    type ProductAdminResponse,
    type ProductInsert,
    productInsertSchema,
    type SpecificationGroup
} from '@repo/schemas';
import { Controller } from 'react-hook-form';
import { Callout } from '../../components/ui/Badge.tsx';
import { Button } from '../../components/ui/Button.tsx';
import {
    CheckboxField,
    FieldGroup,
    TextAreaField,
    TextField
} from '../../components/ui/fields.tsx';
import { Card, Form, RemovableBox, Row, SplitLayout, Stack } from '../../components/ui/layout.tsx';
import { MarkdownField } from '../../components/ui/MarkdownField.tsx';
import { ErrorMessage, useNotify } from '../../components/ui/messages.tsx';
import { Hint } from '../../components/ui/text.tsx';
import { messageAt } from '../../lib/form-errors.ts';
import { formResolver } from '../../lib/form-messages.ts';
import { saveLabel } from '../content/DraftActions.tsx';
import { useSaveForm } from '../content/use-save-form.ts';
import { MeasuresField } from './MeasuresField.tsx';
import { createProduct, updateProduct, useStoreProduct } from './products.api.ts';
import { useReportUnsaved } from './unsaved-parts.tsx';

const MAX_FEATURES = 60;
const MAX_GROUPS = 40;
const MAX_MEASURES = 50;

const resolver = formResolver({ schema: productInsertSchema });

const toValues = (product: ProductAdminResponse | null) => ({
    name: product?.name ?? '',
    description: product?.description ?? null,
    features: product?.features ?? [],
    specifications: product?.specifications ?? [],
    requiresMeasures: product?.requiresMeasures ?? false,
    showsPrice: product?.showsPrice ?? false
});

const toTitle = (text: string): string | null => (text.trim() === '' ? null : text);

/** Data shared by both sites. `product` is `null` for a new one. */
export function GeneralTab({
    product,
    isReadOnly,
    isPublic,
    onCreated
}: {
    readonly product: ProductAdminResponse | null;
    readonly isReadOnly: boolean;
    readonly isPublic: boolean;
    readonly onCreated?: (product: ProductAdminResponse) => void;
}) {
    const store = useStoreProduct();
    const notify = useNotify();
    const { form, submit, isSaving, error } = useSaveForm<ProductAdminResponse, ProductInsert>({
        row: product,
        resolver,
        toValues,
        fields: ['name', 'description', 'features', 'specifications'],
        onCreate: (values) => createProduct({ values }),
        onUpdate: (values) => updateProduct({ id: product?.id ?? '', values }),
        onSaved: (saved) => {
            store(saved);
            notify(`Se guardó el producto «${saved.name}».`);
            if (product === null) onCreated?.(saved);
        }
    });
    const { register, control, formState } = form;
    const { errors, isDirty } = formState;
    useReportUnsaved({ part: 'general', isDirty: isDirty && !isReadOnly });
    const isDisabled = isReadOnly || isSaving;
    return (
        <Form isDisabled={isDisabled} onSubmit={submit}>
            <SplitLayout
                aside={
                    <Card title={isReadOnly ? 'Datos comunes' : 'Guardar'}>
                        <Stack>
                            <Hint>
                                {product === null
                                    ? 'Primero se guardan estos datos. Después se agregan los sitios, las fotos y el resto.'
                                    : 'Estos datos son los mismos en los dos sitios.'}
                            </Hint>
                            {Object.keys(errors).length > 0 && (
                                <Callout tone="danger" role="alert">
                                    Hay datos para revisar.
                                </Callout>
                            )}
                            <ErrorMessage error={error} />
                            {!isReadOnly && (
                                <Row>
                                    <Button
                                        type="submit"
                                        isBusy={isSaving}
                                        disabled={product !== null && !isDirty}
                                    >
                                        {saveLabel({ isPublic })}
                                    </Button>
                                </Row>
                            )}
                        </Stack>
                    </Card>
                }
            >
                <Card title="Datos">
                    <Stack>
                        <TextField
                            label="Nombre"
                            autoComplete="off"
                            error={errors.name?.message}
                            {...register('name')}
                        />
                        <Controller
                            control={control}
                            name="description"
                            render={({ field, fieldState }) => (
                                <MarkdownField
                                    label="Descripción"
                                    value={field.value ?? null}
                                    error={fieldState.error?.message}
                                    isDisabled={isDisabled}
                                    onChange={field.onChange}
                                />
                            )}
                        />
                        <CheckboxField
                            label="Pedir medidas"
                            hint="Quien consulta por este producto tiene que indicar sus medidas."
                            {...register('requiresMeasures')}
                        />
                        <CheckboxField
                            label="Mostrar el precio"
                            hint="Si no, los precios cargados no se ven en los sitios."
                            {...register('showsPrice')}
                        />
                    </Stack>
                </Card>
                <Card title="Beneficios">
                    <Controller
                        control={control}
                        name="features"
                        render={({ field }) => (
                            <FeaturesField
                                values={field.value ?? []}
                                errors={errors.features}
                                onChange={field.onChange}
                            />
                        )}
                    />
                </Card>
                <Card title="Especificaciones">
                    <Controller
                        control={control}
                        name="specifications"
                        render={({ field }) => (
                            <SpecificationsField
                                values={field.value ?? []}
                                errors={errors.specifications}
                                onChange={field.onChange}
                            />
                        )}
                    />
                </Card>
            </SplitLayout>
        </Form>
    );
}

interface ListFieldProps<TItem> {
    readonly values: readonly TItem[];
    readonly errors: unknown;
    readonly onChange: (values: TItem[]) => void;
}

function FeaturesField({ values, errors, onChange }: ListFieldProps<Feature>) {
    return (
        <FieldGroup label="Beneficios" hint="Opcional. Se muestran en este orden.">
            {values.map((feature, index) => (
                <RemovableBox
                    // biome-ignore lint/suspicious/noArrayIndexKey: they have no other identity
                    key={index}
                    label={`Beneficio ${index + 1}`}
                    onRemove={() => onChange(values.filter((_, position) => position !== index))}
                >
                    <TextField
                        label="Título"
                        hint="Opcional."
                        autoComplete="off"
                        error={messageAt({ errors, path: [index, 'title'] })}
                        value={feature.title ?? ''}
                        onChange={({ target }) =>
                            onChange(
                                values.with(index, { ...feature, title: toTitle(target.value) })
                            )
                        }
                    />
                    <TextAreaField
                        label="Texto"
                        rows={2}
                        error={messageAt({ errors, path: [index, 'text'] })}
                        value={feature.text}
                        onChange={({ target }) =>
                            onChange(values.with(index, { ...feature, text: target.value }))
                        }
                    />
                </RemovableBox>
            ))}
            {values.length < MAX_FEATURES && (
                <Row>
                    <Button
                        variant="secondary"
                        onClick={() => onChange([...values, { title: null, text: '' }])}
                    >
                        Agregar un beneficio
                    </Button>
                </Row>
            )}
        </FieldGroup>
    );
}

function SpecificationsField({ values, errors, onChange }: ListFieldProps<SpecificationGroup>) {
    return (
        <FieldGroup
            label="Grupos de medidas"
            hint="Opcional. Cada grupo reúne medidas, por ejemplo las de un sistema de apertura."
        >
            {values.map((group, index) => (
                <RemovableBox
                    // biome-ignore lint/suspicious/noArrayIndexKey: they have no other identity
                    key={index}
                    label={`Grupo ${index + 1}`}
                    onRemove={() => onChange(values.filter((_, position) => position !== index))}
                >
                    <TextField
                        label="Título del grupo"
                        hint="Opcional."
                        autoComplete="off"
                        error={messageAt({ errors, path: [index, 'title'] })}
                        value={group.title ?? ''}
                        onChange={({ target }) =>
                            onChange(values.with(index, { ...group, title: toTitle(target.value) }))
                        }
                    />
                    <MeasuresField
                        label="Medidas"
                        max={MAX_MEASURES}
                        values={group.measures}
                        errors={Array.isArray(errors) ? errors[index]?.measures : undefined}
                        onChange={(measures) =>
                            onChange(values.with(index, { ...group, measures }))
                        }
                    />
                </RemovableBox>
            ))}
            {values.length < MAX_GROUPS && (
                <Row>
                    <Button
                        variant="secondary"
                        onClick={() => onChange([...values, { title: null, measures: [] }])}
                    >
                        Agregar un grupo
                    </Button>
                </Row>
            )}
        </FieldGroup>
    );
}
