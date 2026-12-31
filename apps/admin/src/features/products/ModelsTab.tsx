import {
    type ProductAdminResponse,
    type ProductModel,
    type ProductModelInsert,
    productModelInsertSchema
} from '@repo/schemas';
import { Controller } from 'react-hook-form';
import { Button } from '../../components/ui/Button.tsx';
import { TextAreaField, TextField } from '../../components/ui/fields.tsx';
import { Actions, Form, Stack } from '../../components/ui/layout.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { ErrorMessage } from '../../components/ui/messages.tsx';
import { formResolver } from '../../lib/form-messages.ts';
import { OPTIONAL_TEXT } from '../content/form-controls.tsx';
import { useSaveForm } from '../content/use-save-form.ts';
import { MeasuresField } from './MeasuresField.tsx';
import { PartsCard } from './PartsCard.tsx';
import { describeMeasure } from './product-parts.ts';
import { addPart, updatePart, useStoreProduct } from './products.api.ts';
import { useReportUnsaved } from './unsaved-parts.tsx';

const MAX_MEASURES = 30;

const resolver = formResolver({ schema: productModelInsertSchema });

/** Technical models with their measures. */
export function ModelsTab({
    product,
    isReadOnly
}: {
    readonly product: ProductAdminResponse;
    readonly isReadOnly: boolean;
}) {
    return (
        <PartsCard
            product={product}
            part="models"
            isReadOnly={isReadOnly}
            rows={product.models.map(({ id, code, name, measures }) => ({
                id,
                label: code === null ? name : `${code}: ${name}`,
                detail: measures.length === 0 ? undefined : measures.map(describeMeasure).join('. ')
            }))}
            texts={{
                title: 'Modelos',
                hint: 'Modelos técnicos con sus medidas. Cada cambio se guarda en el momento.',
                empty: 'No tiene modelos.',
                add: 'Agregar un modelo',
                one: 'el modelo',
                removing: 'No se puede deshacer.'
            }}
            renderForm={({ partId, onClose }) => (
                <ModelDialog
                    productId={product.id}
                    model={product.models.find(({ id }) => id === partId) ?? null}
                    onClose={onClose}
                />
            )}
        />
    );
}

const toValues = (row: ProductModel | ProductAdminResponse | null) => {
    const model = row !== null && 'measures' in row ? row : null;
    return {
        code: model?.code ?? null,
        name: model?.name ?? '',
        measures: model?.measures ?? [],
        notes: model?.notes ?? null
    };
};

function ModelDialog({
    productId: id,
    model,
    onClose
}: {
    readonly productId: string;
    readonly model: ProductModel | null;
    readonly onClose: () => void;
}) {
    const store = useStoreProduct();
    const { form, submit, isSaving, error } = useSaveForm<
        ProductModel | ProductAdminResponse,
        ProductModelInsert
    >({
        row: model,
        resolver,
        toValues,
        fields: ['code', 'name', 'measures', 'notes'],
        onCreate: (values) => addPart({ id, part: 'models', values }),
        onUpdate: (values) => updatePart({ id, part: 'models', partId: model?.id ?? '', values }),
        onSaved: (saved) => {
            // Without changes, the form answers the same model.
            if ('models' in saved) store(saved);
            onClose();
        }
    });
    const { isDirty } = form.formState;
    useReportUnsaved({ part: 'modelos-ventana', isDirty });
    const { register, control, formState } = form;
    const { errors } = formState;
    return (
        <Modal
            title={model === null ? 'Agregar un modelo' : 'Editar el modelo'}
            isLocked={isSaving}
            keepsOpenOutside
            hasChanges={isDirty}
            onClose={onClose}
        >
            <Form isDisabled={isSaving} onSubmit={submit}>
                <Stack>
                    <TextField
                        label="Nombre"
                        autoComplete="off"
                        error={errors.name?.message}
                        {...register('name')}
                    />
                    <TextField
                        label="Código"
                        hint="Opcional."
                        autoComplete="off"
                        error={errors.code?.message}
                        {...register('code', OPTIONAL_TEXT)}
                    />
                    <Controller
                        control={control}
                        name="measures"
                        render={({ field }) => (
                            <MeasuresField
                                label="Medidas"
                                max={MAX_MEASURES}
                                values={field.value ?? []}
                                errors={errors.measures}
                                onChange={field.onChange}
                            />
                        )}
                    />
                    <TextAreaField
                        label="Notas"
                        hint="Opcional. Se ven en la página del producto."
                        rows={2}
                        error={errors.notes?.message}
                        {...register('notes', OPTIONAL_TEXT)}
                    />
                    <ErrorMessage error={error} />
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
