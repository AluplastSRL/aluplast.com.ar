import { Controller, type FieldValues } from 'react-hook-form';
import { MarkdownField } from '../../components/ui/MarkdownField.tsx';
import type { ControlledField, FieldOf } from './section-fields.tsx';

/** Long text of a form. Apart from the other fields, so the lists do not load the editor. */
export function MarkdownControl<TValues extends FieldValues>({
    control,
    name,
    ...props
}: ControlledField<TValues> & FieldOf<typeof MarkdownField>) {
    return (
        <Controller
            control={control}
            name={name}
            render={({ field, fieldState }) => (
                <MarkdownField
                    {...props}
                    value={field.value ?? null}
                    error={fieldState.error?.message}
                    onChange={field.onChange}
                />
            )}
        />
    );
}
