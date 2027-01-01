import { buildPagePath, defaultSeo } from '@repo/schemas';
import { type FieldValues, type Path, type UseFormReturn, useWatch } from 'react-hook-form';
import { TextAreaField, TextField } from '../../components/ui/fields.tsx';
import { Card, Stack } from '../../components/ui/layout.tsx';
import { SearchPreview } from '../../components/ui/SearchPreview.tsx';
import { OPTIONAL_TEXT } from './form-controls.tsx';

const textOf = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/**
 * Title and summary for search engines. An empty one shows the text that the site uses in its
 * place, and the preview is what people find.
 */
export function SeoFields<TValues extends FieldValues>({
    form: { control, register, getFieldState, formState },
    defaults,
    path
}: {
    readonly form: UseFormReturn<TValues>;
    readonly defaults: ReturnType<typeof defaultSeo>;
    /** Address of the page, or `null` if it is not known yet. */
    readonly path: string | null;
}) {
    const [titleName, summaryName] = ['seoTitle', 'seoDescription'] as [
        Path<TValues>,
        Path<TValues>
    ];
    const [title, summary] = [
        textOf(useWatch({ control, name: titleName })),
        textOf(useWatch({ control, name: summaryName }))
    ];
    const explain = (own: string, automatic: string | null): string => {
        if (own !== '') return 'Escrito a mano. Si lo borra, vuelve al automático.';
        if (automatic === null) return 'Opcional. Todavía no hay un texto de donde sacarlo.';
        return 'Automático: se usa el texto que ve en gris. Escriba solo si quiere otro.';
    };
    return (
        <Stack>
            <TextField
                label="Título para buscadores"
                hint={explain(title, defaults.title === '' ? null : defaults.title)}
                placeholder={defaults.title}
                error={getFieldState(titleName, formState).error?.message}
                {...register(titleName, OPTIONAL_TEXT)}
            />
            <TextAreaField
                label="Resumen para buscadores"
                hint={explain(summary, defaults.description)}
                placeholder={defaults.description ?? undefined}
                rows={3}
                error={getFieldState(summaryName, formState).error?.message}
                {...register(summaryName, OPTIONAL_TEXT)}
            />
            <SearchPreview
                path={path}
                title={title || defaults.title}
                description={summary || defaults.description}
            />
        </Stack>
    );
}

/** The same fields for a page whose name and texts are in the form that is being edited. */
export function SeoCard<TValues extends FieldValues>({
    form,
    kind,
    name,
    texts
}: {
    readonly form: UseFormReturn<TValues>;
    readonly kind: Parameters<typeof buildPagePath>[0]['kind'];
    readonly name: Path<TValues>;
    /** Where the summary comes from, the preferred one first. */
    readonly texts: readonly Path<TValues>[];
}) {
    const slugName = 'slug' as Path<TValues>;
    const values: readonly unknown[] = useWatch({
        control: form.control,
        name: [slugName, name, ...texts]
    });
    const [slug = '', title = '', ...others] = values.map(textOf);
    return (
        <Card title="Buscadores">
            <SeoFields
                form={form}
                defaults={defaultSeo({ name: title, texts: others })}
                path={slug === '' ? null : buildPagePath({ kind, slug })}
            />
        </Card>
    );
}
