import { SITE_LABELS, SITES, type Site, siteSchema } from '@repo/schemas';
import type { ComponentProps } from 'react';
import {
    type Control,
    Controller,
    type FieldValues,
    type Path,
    type UseFormReturn
} from 'react-hook-form';
import { SelectField, TextAreaField, TextField } from '../../components/ui/fields.tsx';
import { Card, Stack } from '../../components/ui/layout.tsx';
import { MarkdownField } from '../../components/ui/MarkdownField.tsx';
import { DateField } from '../../components/ui/value-fields.tsx';
import { ImageField, VideoField } from '../media/ImageField.tsx';
import { OPTIONAL_TEXT } from './form-controls.tsx';
import type { OrderGroup } from './OrderDialog.tsx';

interface ControlledField<TValues extends FieldValues> {
    readonly control: Control<TValues>;
    readonly name: Path<TValues>;
}

type FieldOf<TField extends (props: never) => unknown> = Omit<
    Parameters<TField>[0],
    'value' | 'error' | 'onChange'
>;

/** Long text of a form. */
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

/** Picture of a form. */
export function ImageControl<TValues extends FieldValues>({
    control,
    name,
    ...props
}: ControlledField<TValues> & FieldOf<typeof ImageField>) {
    return (
        <Controller
            control={control}
            name={name}
            render={({ field, fieldState }) => (
                <ImageField
                    {...props}
                    value={field.value ?? null}
                    error={fieldState.error?.message}
                    onChange={field.onChange}
                />
            )}
        />
    );
}

/** Video of a form. */
export function VideoControl<TValues extends FieldValues>({
    control,
    name,
    ...props
}: ControlledField<TValues> & FieldOf<typeof VideoField>) {
    return (
        <Controller
            control={control}
            name={name}
            render={({ field, fieldState }) => (
                <VideoField
                    {...props}
                    value={field.value ?? null}
                    error={fieldState.error?.message}
                    onChange={field.onChange}
                />
            )}
        />
    );
}

/** Day of a form. */
export function DateControl<TValues extends FieldValues>({
    control,
    name,
    ...props
}: ControlledField<TValues> & FieldOf<typeof DateField>) {
    return (
        <Controller
            control={control}
            name={name}
            render={({ field, fieldState }) => (
                <DateField
                    {...props}
                    value={field.value ?? null}
                    error={fieldState.error?.message}
                    onChange={field.onChange}
                />
            )}
        />
    );
}

/** Selector whose value never changes after creating the row. */
export function FixedSelect<TValues extends FieldValues>({
    control,
    name,
    isNew,
    children,
    ...props
}: ControlledField<TValues> & {
    readonly label: string;
    readonly isNew: boolean;
    readonly children: ComponentProps<'select'>['children'];
}) {
    return (
        <Controller
            control={control}
            name={name}
            render={({ field, fieldState }) => (
                <SelectField
                    {...props}
                    hint={isNew ? 'No se puede cambiar después.' : 'No se puede cambiar.'}
                    disabled={!isNew}
                    error={fieldState.error?.message}
                    ref={field.ref}
                    value={field.value}
                    onBlur={field.onBlur}
                    onChange={field.onChange}
                >
                    {children}
                </SelectField>
            )}
        />
    );
}

const SITE_OPTIONS = SITES.map((site) => (
    <option key={site} value={site}>
        {SITE_LABELS[site]}
    </option>
));

/** Site that shows a row. */
export function SiteField<TValues extends FieldValues>(
    props: ControlledField<TValues> & { readonly isNew: boolean }
) {
    return (
        <FixedSelect {...props} label="Sitio">
            {SITE_OPTIONS}
        </FixedSelect>
    );
}

/** Filter by site of a list. */
export function SiteFilter({
    value,
    onChange
}: {
    readonly value: Site | undefined;
    readonly onChange: (site: Site | undefined) => void;
}) {
    return (
        <SelectField
            label="Sitio"
            value={value ?? ''}
            onChange={({ target }) => onChange(siteSchema.safeParse(target.value).data)}
        >
            <option value="">Todos</option>
            {SITE_OPTIONS}
        </SelectField>
    );
}

/** Title and summary that search engines show. */
export function SeoCard<TValues extends FieldValues>({
    form: { register, getFieldState, formState },
    titleHint = 'Opcional. Si queda vacío, se usa el nombre.',
    summaryHint = 'Opcional. Si queda vacío, el sitio lo arma con la descripción.'
}: {
    readonly form: UseFormReturn<TValues>;
    readonly titleHint?: string;
    readonly summaryHint?: string;
}) {
    const [title, summary] = ['seoTitle', 'seoDescription'] as Path<TValues>[] as [
        Path<TValues>,
        Path<TValues>
    ];
    return (
        <Card title="Buscadores">
            <Stack>
                <TextField
                    label="Título para buscadores"
                    hint={titleHint}
                    error={getFieldState(title, formState).error?.message}
                    {...register(title, OPTIONAL_TEXT)}
                />
                <TextAreaField
                    label="Resumen para buscadores"
                    hint={summaryHint}
                    rows={3}
                    error={getFieldState(summary, formState).error?.message}
                    {...register(summary, OPTIONAL_TEXT)}
                />
            </Stack>
        </Card>
    );
}

interface NamedRow {
    readonly id: string;
    readonly name: string;
}

const toItems = (rows: readonly NamedRow[]) => rows.map(({ id, name }) => ({ id, label: name }));

/** The whole list has one order. */
export const oneGroup =
    (label: string) =>
    (rows: readonly NamedRow[]): readonly OrderGroup[] => [
        { id: 'all', label, items: toItems(rows) }
    ];

/** Each site has its own order. */
export const siteGroups = (
    rows: readonly (NamedRow & { readonly site: Site })[]
): readonly OrderGroup[] =>
    SITES.map((site) => ({
        id: site,
        label: SITE_LABELS[site],
        items: toItems(rows.filter((row) => row.site === site))
    }));
