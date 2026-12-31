import {
    CURRENCIES,
    type Currency,
    FINISH_KIND_LABELS,
    FINISH_KINDS,
    type Money,
    offeredFinishIds,
    type ProductAdminResponse,
    type ProductVariantAdminResponse,
    VARIANT_AVAILABILITIES
} from '@repo/schemas';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Controller, useWatch } from 'react-hook-form';
import { Button } from '../../components/ui/Button.tsx';
import { SelectField, TextField } from '../../components/ui/fields.tsx';
import { Actions, FieldRow, Form, Row, Stack } from '../../components/ui/layout.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { ErrorMessage } from '../../components/ui/messages.tsx';
import { NumberField } from '../../components/ui/number-fields.tsx';
import { Hint } from '../../components/ui/text.tsx';
import { firstMessage } from '../../lib/form-errors.ts';
import { AVAILABILITY_LABELS } from '../../lib/labels.ts';
import { formatMoney } from '../../lib/money.ts';
import { finishSection, lineSection } from '../catalog/sections.ts';
import { OPTIONAL_TEXT } from '../content/form-controls.tsx';
import { useSaveForm } from '../content/use-save-form.ts';
import { PartsCard } from './PartsCard.tsx';
import { finishName, lineName, variantName } from './product-parts.ts';
import { addPart, updatePart, useStoreProduct } from './products.api.ts';
import { useReportUnsaved } from './unsaved-parts.tsx';
import {
    toVariantBody,
    toVariantValues,
    type VariantValues,
    variantResolver
} from './variant-form.ts';

const describePrice = ({ priceAmount: amount, currency }: ProductVariantAdminResponse): string =>
    amount === null || currency === null ? 'Sin precio' : formatMoney({ amount, currency });

/** Combinations that are really offered, with their price. */
export function VariantsTab({
    product,
    isReadOnly
}: {
    readonly product: ProductAdminResponse;
    readonly isReadOnly: boolean;
}) {
    const lines = useQuery(lineSection.api.allQuery());
    const finishes = useQuery(finishSection.api.allQuery());
    return (
        <Stack>
            <ErrorMessage error={lines.error ?? finishes.error} />
            <PartsCard
                product={product}
                part="variants"
                isReadOnly={isReadOnly}
                rows={product.variants.map((variant) => ({
                    id: variant.id,
                    label: variantName({
                        variant,
                        product,
                        lines: lines.data,
                        finishes: finishes.data
                    }),
                    detail: `${AVAILABILITY_LABELS[variant.availability]}. ${describePrice(variant)}`
                }))}
                texts={{
                    title: 'Variantes y precios',
                    hint: `Cargue solo las combinaciones que se venden: el resto queda para consultar. ${product.showsPrice ? 'Los precios se ven en los sitios.' : 'Los precios no se ven en los sitios. Se cambia en General.'} Cada cambio se guarda en el momento.`,
                    empty: 'No tiene variantes.',
                    add: 'Agregar una variante',
                    one: 'la variante',
                    removing:
                        'También se quitan del producto sus fotos. Los pedidos ya recibidos no cambian. No se puede deshacer.'
                }}
                renderForm={({ partId, onClose }) => (
                    <VariantDialog
                        product={product}
                        variant={product.variants.find(({ id }) => id === partId) ?? null}
                        onClose={onClose}
                    />
                )}
            />
        </Stack>
    );
}

function VariantDialog({
    product,
    variant,
    onClose
}: {
    readonly product: ProductAdminResponse;
    readonly variant: ProductVariantAdminResponse | null;
    readonly onClose: () => void;
}) {
    const { id } = product;
    const store = useStoreProduct();
    const lines = useQuery(lineSection.api.allQuery());
    const { form, submit, isSaving, error } = useSaveForm<
        ProductVariantAdminResponse | ProductAdminResponse,
        VariantValues
    >({
        row: variant,
        resolver: variantResolver,
        toValues: toVariantValues,
        fields: ['name', 'sku', 'productLineId', 'availability', 'finishIds'],
        onCreate: (values) => addPart({ id, part: 'variants', values: toVariantBody(values) }),
        onUpdate: (values) =>
            updatePart({
                id,
                part: 'variants',
                partId: variant?.id ?? '',
                values: toVariantBody(values)
            }),
        onSaved: (saved) => {
            // Without changes, the form answers the same variant.
            if ('variants' in saved) store(saved);
            onClose();
        }
    });
    const { isDirty } = form.formState;
    useReportUnsaved({ part: 'variantes-ventana', isDirty });
    const { register, control, formState } = form;
    const { errors } = formState;
    const productLineId = useWatch({ control, name: 'productLineId' });
    return (
        <Modal
            title={variant === null ? 'Agregar una variante' : 'Editar la variante'}
            isLocked={isSaving}
            keepsOpenOutside
            hasChanges={isDirty}
            onClose={onClose}
        >
            <Form isDisabled={isSaving} onSubmit={submit}>
                <Stack>
                    <TextField
                        label="Nombre"
                        hint="Opcional. Si queda vacío, se identifica por su línea y sus colores."
                        autoComplete="off"
                        error={errors.name?.message}
                        {...register('name', OPTIONAL_TEXT)}
                    />
                    <TextField
                        label="Código interno"
                        hint="Opcional. No se repite entre productos."
                        autoComplete="off"
                        error={errors.sku?.message}
                        {...register('sku', OPTIONAL_TEXT)}
                    />
                    {product.lines.length > 0 && (
                        <Controller
                            control={control}
                            name="productLineId"
                            render={({ field, fieldState }) => (
                                <SelectField
                                    label="Línea"
                                    error={fieldState.error?.message}
                                    ref={field.ref}
                                    value={field.value ?? ''}
                                    onChange={({ target }) =>
                                        field.onChange(target.value === '' ? null : target.value)
                                    }
                                >
                                    <option value="">Ninguna en particular</option>
                                    {product.lines.map((line) => (
                                        <option key={line.id} value={line.id}>
                                            {lineName({ lines: lines.data, lineId: line.lineId })}
                                        </option>
                                    ))}
                                </SelectField>
                            )}
                        />
                    )}
                    <Controller
                        control={control}
                        name="finishIds"
                        render={({ field, fieldState }) => (
                            <FinishFields
                                product={product}
                                productLineId={productLineId}
                                values={field.value}
                                error={firstMessage(fieldState.error)}
                                onChange={field.onChange}
                            />
                        )}
                    />
                    <SelectField
                        label="Disponibilidad"
                        error={errors.availability?.message}
                        {...register('availability')}
                    >
                        {VARIANT_AVAILABILITIES.map((value) => (
                            <option key={value} value={value}>
                                {AVAILABILITY_LABELS[value]}
                            </option>
                        ))}
                    </SelectField>
                    <Controller
                        control={control}
                        name="price"
                        render={({ field }) => (
                            <PriceField
                                value={field.value}
                                error={firstMessage(errors.price)}
                                onChange={field.onChange}
                            />
                        )}
                    />
                    <Controller
                        control={control}
                        name="taxIncluded"
                        render={({ field }) => (
                            <SelectField
                                label="Impuestos"
                                value={field.value === null ? '' : String(field.value)}
                                onChange={({ target }) =>
                                    field.onChange(
                                        target.value === '' ? null : target.value === 'true'
                                    )
                                }
                            >
                                <option value="">Sin confirmar</option>
                                <option value="true">Incluidos en el precio</option>
                                <option value="false">No incluidos en el precio</option>
                            </SelectField>
                        )}
                    />
                    <ErrorMessage
                        error={error}
                        overrides={{
                            conflict:
                                'Otra variante ya usa ese código interno, quizás de otro producto.'
                        }}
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

/** One color of structure and one fabric, among the ones that the product offers. */
function FinishFields({
    product,
    productLineId,
    values,
    error,
    onChange
}: {
    readonly product: ProductAdminResponse;
    readonly productLineId: string | null;
    readonly values: readonly string[];
    readonly error: string | undefined;
    readonly onChange: (values: readonly string[]) => void;
}) {
    const finishes = useQuery(finishSection.api.allQuery());
    if (finishes.data === undefined) {
        return finishes.isPending ? (
            <Hint>Cargando…</Hint>
        ) : (
            <ErrorMessage error={finishes.error} />
        );
    }
    const known = finishes.data;
    const offered = offeredFinishIds({ finishes: product.finishes, productLineId });
    // A deleted one has no kind here: it stays until somebody takes it out.
    const lost = values.filter((id) => !known.some((row) => row.id === id));
    const chosen = (kind: (typeof FINISH_KINDS)[number]) =>
        values.find((id) => known.some((row) => row.id === id && row.kind === kind));
    return (
        <>
            {FINISH_KINDS.map((kind) => {
                const current = chosen(kind);
                const isOffered = current === undefined || offered.has(current);
                const options = known.filter(
                    (row) => row.kind === kind && (offered.has(row.id) || row.id === current)
                );
                if (options.length === 0) return null;
                return (
                    <SelectField
                        key={kind}
                        label={FINISH_KIND_LABELS[kind]}
                        error={
                            isOffered
                                ? error
                                : 'El producto no la ofrece en esta línea. Si guarda, la variante la conserva.'
                        }
                        value={current ?? ''}
                        onChange={({ target }) => {
                            // Always in the same order, so choosing the same one is no change.
                            const next = FINISH_KINDS.flatMap((value) => {
                                const id = value === kind ? target.value : chosen(value);
                                return id === undefined || id === '' ? [] : [id];
                            });
                            onChange([...lost, ...next]);
                        }}
                    >
                        <option value="">Sin definir</option>
                        {options.map(({ id, name }) => (
                            <option key={id} value={id}>
                                {name}
                            </option>
                        ))}
                    </SelectField>
                );
            })}
            {lost.map((id) => (
                <Row key={id}>
                    <Hint>{finishName({ finishes: known, finishId: id })}</Hint>
                    <Button
                        variant="secondary"
                        onClick={() => onChange(values.filter((value) => value !== id))}
                    >
                        Quitar
                    </Button>
                </Row>
            ))}
            {offered.size === 0 && (
                <Hint>El producto no tiene colores. Se marcan en Líneas y colores.</Hint>
            )}
        </>
    );
}

/** Amount with its currency. Without amount there is no price, which is not zero. */
function PriceField({
    value,
    error,
    onChange
}: {
    readonly value: Money | null;
    readonly error: string | undefined;
    readonly onChange: (value: Money | null) => void;
}) {
    const [chosen, setChosen] = useState<Currency>(value?.currency ?? 'ARS');
    const currency = value?.currency ?? chosen;
    return (
        <FieldRow>
            <NumberField
                label="Precio"
                hint="Opcional. Vacío significa sin precio."
                decimals={2}
                hasThousands
                error={error}
                value={value === null ? null : value.amount / 100}
                onChange={(amount) =>
                    onChange(
                        amount === null ? null : { amount: Math.round(amount * 100), currency }
                    )
                }
            />
            <SelectField
                label="Moneda"
                value={currency}
                onChange={({ target }) => {
                    const next = CURRENCIES.find((option) => option === target.value);
                    if (next === undefined) return;
                    setChosen(next);
                    if (value !== null) onChange({ ...value, currency: next });
                }}
            >
                {CURRENCIES.map((option) => (
                    <option key={option} value={option}>
                        {option}
                    </option>
                ))}
            </SelectField>
        </FieldRow>
    );
}
