import type { FieldValues, Path, PathValue, UseFormReturn } from 'react-hook-form';
import { TextField } from '../../components/ui/fields.tsx';
import { toSlug } from '../../lib/slug.ts';

/** Text that can be empty, which is saved as an unknown value. */
export const OPTIONAL_TEXT = {
    setValueAs: (value: unknown) =>
        typeof value === 'string' && value.trim() === '' ? null : value
} as const;

/** Name and address. In a new row, an empty address is suggested from the name. */
export function NameFields<TValues extends FieldValues>({
    form,
    name,
    slug,
    isNew,
    nameLabel = 'Nombre',
    slugLabel,
    slugHint
}: {
    readonly form: UseFormReturn<TValues>;
    readonly name: Path<TValues>;
    readonly slug: Path<TValues>;
    /** An address that already exists never changes by itself. */
    readonly isNew: boolean;
    readonly nameLabel?: string;
    readonly slugLabel: string;
    readonly slugHint: string;
}) {
    const { register, getFieldState, getValues, setValue, formState } = form;
    const suggest = (): void => {
        if (!isNew || String(getValues(slug) ?? '') !== '') return;
        const text = toSlug({ text: String(getValues(name) ?? '') });
        setValue(slug, text as PathValue<TValues, Path<TValues>>, {
            shouldDirty: true,
            shouldValidate: formState.isSubmitted
        });
    };
    const message = (field: Path<TValues>) => getFieldState(field, formState).error?.message;
    return (
        <>
            <TextField
                label={nameLabel}
                autoComplete="off"
                error={message(name)}
                // Enter sends the form without leaving the field.
                onKeyDown={({ key }) => key === 'Enter' && suggest()}
                {...register(name, { onBlur: suggest })}
            />
            <TextField
                label={slugLabel}
                autoComplete="off"
                spellCheck={false}
                hint={slugHint}
                error={message(slug)}
                {...register(slug)}
            />
        </>
    );
}
