import {
    buildPagePath,
    type CurrentUserResponse,
    NEWS_KINDS,
    SOCIAL_NETWORKS
} from '@repo/schemas';
import { useWatch } from 'react-hook-form';
import { SelectField, TextAreaField, TextField } from '../../components/ui/fields.tsx';
import { Card, Stack } from '../../components/ui/layout.tsx';
import { NEWS_KIND_LABELS, SOCIAL_NETWORK_LABELS } from '../../lib/labels.ts';
import { ContentEditor, type ContentFields } from '../content/ContentEditor.tsx';
import { NameFields, OPTIONAL_TEXT } from '../content/form-controls.tsx';
import { MarkdownControl } from '../content/MarkdownControl.tsx';
import { DateControl, FixedSelect, SeoCard, SiteField } from '../content/section-fields.tsx';
import { GalleryCard } from './GalleryCard.tsx';
import type { NewsValues } from './news-form.ts';
import { pageAddressHint } from './page-texts.ts';
import { type NewsRow, newsSection } from './sections.ts';

/** Creates or edits an article or a post. `id` is `null` for a new one. */
export function NewsItemPage({
    id,
    user
}: {
    readonly id: string | null;
    readonly user: CurrentUserResponse;
}) {
    return (
        <ContentEditor
            id={id}
            section={newsSection}
            user={user}
            below={(input) => <GalleryCard api={newsSection.api} {...input} />}
        >
            {(fields) => <NewsFields {...fields} />}
        </ContentEditor>
    );
}

function NewsFields({ form, row, isDisabled }: ContentFields<NewsRow, NewsValues>) {
    const { register, control, formState } = form;
    const { errors } = formState;
    const isNew = row === null;
    const isArticle = useWatch({ control, name: 'kind' }) === 'article';
    return (
        <>
            <Card title="Datos">
                <Stack>
                    <FixedSelect control={control} name="kind" label="Tipo" isNew={isNew}>
                        {NEWS_KINDS.map((kind) => (
                            <option key={kind} value={kind}>
                                {NEWS_KIND_LABELS[kind]}
                            </option>
                        ))}
                    </FixedSelect>
                    {isArticle ? (
                        <NameFields
                            form={form}
                            name="title"
                            slug="slug"
                            isNew={isNew}
                            nameLabel="Título"
                            slugLabel="Dirección"
                            slugHint={pageAddressHint({
                                path: buildPagePath({ kind: 'news', slug: 'titulo' })
                            })}
                        />
                    ) : (
                        <TextField
                            label="Título"
                            autoComplete="off"
                            error={errors.title?.message}
                            {...register('title')}
                        />
                    )}
                    <SiteField control={control} name="site" isNew={isNew} />
                    <DateControl
                        control={control}
                        name="publishedAt"
                        label="Fecha"
                        hint="Es la que ven los visitantes y ordena las novedades. Vacía, se completa al publicar. Una fecha futura no demora la publicación."
                    />
                    {!isArticle && (
                        <>
                            <SelectField
                                label="Red social"
                                error={errors.socialNetwork?.message}
                                {...register('socialNetwork')}
                            >
                                {SOCIAL_NETWORKS.map((network) => (
                                    <option key={network} value={network}>
                                        {SOCIAL_NETWORK_LABELS[network]}
                                    </option>
                                ))}
                            </SelectField>
                            <TextField
                                label="Enlace a la publicación"
                                hint="No tiene página propia: el sitio lleva a la publicación original."
                                spellCheck={false}
                                error={errors.externalUrl?.message}
                                {...register('externalUrl')}
                            />
                        </>
                    )}
                    <TextAreaField
                        label={isArticle ? 'Resumen' : 'Texto de la publicación'}
                        hint={isArticle ? 'Opcional. Se ve en los listados.' : 'Opcional.'}
                        error={errors.summary?.message}
                        {...register('summary', OPTIONAL_TEXT)}
                    />
                    {isArticle && (
                        <>
                            <TextField
                                label="Tema"
                                hint="Opcional. Escríbalo siempre igual para agrupar las novedades."
                                autoComplete="off"
                                error={errors.category?.message}
                                {...register('category', OPTIONAL_TEXT)}
                            />
                            <MarkdownControl
                                control={control}
                                name="body"
                                label="Contenido"
                                isDisabled={isDisabled}
                            />
                        </>
                    )}
                </Stack>
            </Card>
            {isArticle && (
                <SeoCard
                    form={form}
                    titleHint="Opcional. Si queda vacío, se usa el título."
                    summaryHint="Opcional. Si queda vacío, el sitio usa el resumen o el contenido."
                />
            )}
        </>
    );
}
