import { MEASURE_UNITS, type Measure } from '@repo/schemas';
import { Button } from '../../components/ui/Button.tsx';
import { FieldGroup, SelectField, TextField } from '../../components/ui/fields.tsx';
import { FieldRow, RemovableBox, Row } from '../../components/ui/layout.tsx';
import { NumberField, NumberListField } from '../../components/ui/number-fields.tsx';
import { messageAt } from '../../lib/form-errors.ts';
import { MEASURE_UNIT_LABELS } from '../../lib/labels.ts';

const KINDS: Readonly<Record<Measure['kind'], string>> = {
    range: 'Desde y hasta',
    set: 'Valores fijos',
    text: 'Texto'
};

/** Measure of another kind that keeps what still makes sense. */
function toKind({
    measure,
    kind
}: {
    readonly measure: Measure;
    readonly kind: Measure['kind'];
}): Measure {
    const { label } = measure;
    const unit = measure.kind === 'text' ? 'mm' : measure.unit;
    if (kind === 'text') return { kind, label, text: '' };
    if (kind === 'set') return { kind, label, values: [], unit };
    return { kind, label, min: Number.NaN, max: Number.NaN, unit };
}

/** Measures as the manufacturer publishes them: a range, some values or a text. */
export function MeasuresField({
    label,
    hint,
    max,
    values,
    errors,
    onChange
}: {
    readonly label: string;
    readonly hint?: string;
    readonly max: number;
    readonly values: readonly Measure[];
    /** Errors of the form for this list. */
    readonly errors: unknown;
    readonly onChange: (values: Measure[]) => void;
}) {
    return (
        <FieldGroup label={label} hint={hint} error={messageAt({ errors, path: [] })}>
            {values.map((measure, index) => {
                const change = (next: Measure) => onChange(values.with(index, next));
                const errorOf = (name: string) =>
                    messageAt({ errors, path: [index, name], isDeep: true });
                return (
                    <RemovableBox
                        // biome-ignore lint/suspicious/noArrayIndexKey: they have no other identity
                        key={index}
                        label={`Medida ${index + 1}`}
                        onRemove={() =>
                            onChange(values.filter((_, position) => position !== index))
                        }
                    >
                        <FieldRow>
                            <TextField
                                label="Qué se mide"
                                autoComplete="off"
                                error={errorOf('label')}
                                value={measure.label}
                                onChange={({ target }) =>
                                    change({ ...measure, label: target.value })
                                }
                            />
                            <SelectField
                                label="Cómo se indica"
                                value={measure.kind}
                                onChange={({ target }) => {
                                    const kind = (['range', 'set', 'text'] as const).find(
                                        (value) => value === target.value
                                    );
                                    if (kind !== undefined) change(toKind({ measure, kind }));
                                }}
                            >
                                {Object.entries(KINDS).map(([kind, text]) => (
                                    <option key={kind} value={kind}>
                                        {text}
                                    </option>
                                ))}
                            </SelectField>
                        </FieldRow>
                        {measure.kind === 'text' ? (
                            <TextField
                                label="Texto"
                                autoComplete="off"
                                error={errorOf('text')}
                                value={measure.text}
                                onChange={({ target }) =>
                                    change({ ...measure, text: target.value })
                                }
                            />
                        ) : (
                            <FieldRow>
                                {measure.kind === 'range' ? (
                                    <>
                                        <NumberField
                                            label="Desde"
                                            error={errorOf('min')}
                                            value={measure.min}
                                            onChange={(value) =>
                                                change({ ...measure, min: value ?? Number.NaN })
                                            }
                                        />
                                        <NumberField
                                            label="Hasta"
                                            error={errorOf('max')}
                                            value={measure.max}
                                            onChange={(value) =>
                                                change({ ...measure, max: value ?? Number.NaN })
                                            }
                                        />
                                    </>
                                ) : (
                                    <NumberListField
                                        label="Valores"
                                        hint="Separados con punto y coma, por ejemplo 60; 70,5; 80."
                                        error={errorOf('values')}
                                        values={measure.values}
                                        onChange={(next) => change({ ...measure, values: next })}
                                    />
                                )}
                                <SelectField
                                    label="Unidad"
                                    value={measure.unit}
                                    onChange={({ target }) => {
                                        const unit = MEASURE_UNITS.find(
                                            (value) => value === target.value
                                        );
                                        if (unit !== undefined) change({ ...measure, unit });
                                    }}
                                >
                                    {MEASURE_UNITS.map((unit) => (
                                        <option key={unit} value={unit}>
                                            {MEASURE_UNIT_LABELS[unit]}
                                        </option>
                                    ))}
                                </SelectField>
                            </FieldRow>
                        )}
                    </RemovableBox>
                );
            })}
            {values.length < max && (
                <Row>
                    <Button
                        variant="secondary"
                        onClick={() =>
                            onChange([
                                ...values,
                                {
                                    kind: 'range',
                                    label: '',
                                    min: Number.NaN,
                                    max: Number.NaN,
                                    unit: 'mm'
                                }
                            ])
                        }
                    >
                        Agregar una medida
                    </Button>
                </Row>
            )}
        </FieldGroup>
    );
}
