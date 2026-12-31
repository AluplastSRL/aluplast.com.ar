import type { AttributeAdminResponse, ProductAdminResponse } from '@repo/schemas';
import { CheckboxField, FieldGroup, SelectField } from '../../components/ui/fields.tsx';
import { Card, ChoiceGrid, Form, SplitLayout, Stack } from '../../components/ui/layout.tsx';
import { NumberField } from '../../components/ui/number-fields.tsx';
import { Hint } from '../../components/ui/text.tsx';
import { DraftCard } from '../content/DraftActions.tsx';
import { type AttributeChoice, readAttributes, setAttribute } from './product-parts.ts';
import { usePartDraft } from './use-part-draft.ts';

/** Values with which the product is found when filtering. */
export function AttributesTab({
    product,
    attributes,
    isReadOnly,
    isPublic
}: {
    readonly product: ProductAdminResponse;
    readonly attributes: readonly AttributeAdminResponse[];
    readonly isReadOnly: boolean;
    readonly isPublic: boolean;
}) {
    const draft = usePartDraft<AttributeChoice>({
        product,
        part: 'attributes',
        unsavedName: 'filtros',
        isReadOnly,
        read: readAttributes,
        saved: 'Se guardaron los filtros del producto.'
    });
    return (
        <Form isDisabled={isReadOnly || draft.isSaving} onSubmit={() => {}}>
            <SplitLayout
                aside={
                    <DraftCard
                        draft={draft}
                        isPublic={isPublic}
                        isReadOnly={isReadOnly}
                        isBlocked={draft.items.some(
                            (item) => item.type === 'number' && Number.isNaN(item.value)
                        )}
                        hint="Sirven para encontrar el producto al filtrar y se muestran en su página. Los atributos se crean en Atributos."
                    />
                }
            >
                <Card title="Filtros">
                    <Stack>
                        {attributes.map((attribute) => (
                            <AttributeField
                                key={attribute.id}
                                attribute={attribute}
                                value={draft.items.find(
                                    ({ attributeId }) => attributeId === attribute.id
                                )}
                                onChange={(value) =>
                                    draft.change((values) =>
                                        setAttribute({ values, attributeId: attribute.id, value })
                                    )
                                }
                            />
                        ))}
                    </Stack>
                </Card>
            </SplitLayout>
        </Form>
    );
}

function AttributeField({
    attribute: { id: attributeId, name, type, unit, options },
    value,
    onChange
}: {
    readonly attribute: AttributeAdminResponse;
    readonly value: AttributeChoice | undefined;
    readonly onChange: (value: AttributeChoice | null) => void;
}) {
    if (type === 'number') {
        return (
            <NumberField
                label={unit === null ? name : `${name} (${unit})`}
                value={value?.type === 'number' ? value.value : null}
                onChange={(next) =>
                    onChange(next === null ? null : { type, attributeId, value: next })
                }
            />
        );
    }
    if (type === 'boolean') {
        return (
            <SelectField
                label={name}
                value={value?.type === 'boolean' ? String(value.value) : ''}
                onChange={({ target }) =>
                    onChange(
                        target.value === ''
                            ? null
                            : { type, attributeId, value: target.value === 'true' }
                    )
                }
            >
                <option value="">Sin definir</option>
                <option value="true">Sí</option>
                <option value="false">No</option>
            </SelectField>
        );
    }
    const chosen = value?.type === 'option' ? value.optionIds : [];
    return (
        <FieldGroup label={name}>
            {options.length === 0 && <Hint>Este atributo todavía no tiene opciones.</Hint>}
            <ChoiceGrid>
                {options.map((option) => (
                    <CheckboxField
                        key={option.id}
                        label={option.name}
                        checked={chosen.includes(option.id)}
                        onChange={({ target }) => {
                            const others = chosen.filter((id) => id !== option.id);
                            const optionIds = target.checked
                                ? [...others, option.id].sort()
                                : others;
                            onChange(
                                optionIds.length === 0 ? null : { type, attributeId, optionIds }
                            );
                        }}
                    />
                ))}
            </ChoiceGrid>
        </FieldGroup>
    );
}
