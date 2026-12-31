import { Trash2 } from 'lucide-react';
import { Button, IconButton } from './Button.tsx';
import { FieldGroup, TextAreaField } from './fields.tsx';

/** Short texts, one under the other, such as the details of a fabric. */
export function TextListField({
    label,
    hint,
    itemLabel,
    addLabel,
    max,
    values,
    errors = [],
    onChange
}: {
    readonly label: string;
    readonly hint?: string;
    /** Name of each control, followed by its number. */
    readonly itemLabel: string;
    readonly addLabel: string;
    readonly max: number;
    readonly values: readonly string[];
    readonly errors?: readonly (string | undefined)[];
    readonly onChange: (values: string[]) => void;
}) {
    return (
        <FieldGroup label={label} hint={hint}>
            {values.map((value, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: the texts have no other identity
                <div key={index} className="flex items-start gap-2">
                    <div className="flex-1">
                        <TextAreaField
                            label={`${itemLabel} ${index + 1}`}
                            rows={2}
                            value={value}
                            error={errors[index]}
                            onChange={({ target }) => onChange(values.with(index, target.value))}
                        />
                    </div>
                    <IconButton
                        label={`Quitar: ${itemLabel} ${index + 1}`}
                        icon={Trash2}
                        onClick={() => onChange(values.filter((_, position) => position !== index))}
                    />
                </div>
            ))}
            {values.length < max && (
                <div>
                    <Button variant="secondary" onClick={() => onChange([...values, ''])}>
                        {addLabel}
                    </Button>
                </div>
            )}
        </FieldGroup>
    );
}
