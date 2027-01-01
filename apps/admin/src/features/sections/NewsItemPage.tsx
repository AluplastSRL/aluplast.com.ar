import { buildPagePath, type CurrentUserResponse, type NewsArticleInsert } from '@repo/schemas';
import { TextAreaField, TextField } from '../../components/ui/fields.tsx';
import { Card, Stack } from '../../components/ui/layout.tsx';
import { ContentEditor, type ContentFields } from '../content/ContentEditor.tsx';
import { ContentLoader } from '../content/ContentHeader.tsx';
import { NameFields, OPTIONAL_TEXT } from '../content/form-controls.tsx';
import { MarkdownControl } from '../content/MarkdownControl.tsx';
import { SeoCard } from '../content/SeoCard.tsx';
import { DateControl, SiteField } from '../content/section-fields.tsx';
import { GalleryCard } from './GalleryCard.tsx';
import { pageAddressHint } from './page-texts.ts';
import { SocialPostView } from './SocialPostView.tsx';
import { type NewsRow, newsSection } from './sections.ts';

/** Creates or edits an article, or shows a post of a network. `id` is `null` for a new one. */
export function NewsItemPage({
    id,
    user
}: {
    readonly id: string | null;
    readonly user: CurrentUserResponse;
}) {
    if (id === null) return <ArticleEditor id={null} user={user} />;
    return (
        <ContentLoader id={id} section={newsSection}>
            {(row) =>
                row.kind === 'article' ? (
                    <ArticleEditor id={id} user={user} />
                ) : (
                    <SocialPostView row={row} user={user} />
                )
            }
        </ContentLoader>
    );
}

function ArticleEditor({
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
            {(fields) => <ArticleFields {...fields} />}
        </ContentEditor>
    );
}

function ArticleFields({ form, row, isDisabled }: ContentFields<NewsRow, NewsArticleInsert>) {
    const { register, control, formState } = form;
    const { errors } = formState;
    const isNew = row === null;
    return (
        <>
            <Card title="Datos">
                <Stack>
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
                    <SiteField control={control} name="site" isNew={isNew} />
                    <DateControl
                        control={control}
                        name="publishedAt"
                        label="Fecha"
                        hint="Es la que ven los visitantes y ordena las novedades. Vacía, se completa al publicar. Una fecha futura no demora la publicación."
                    />
                    <TextAreaField
                        label="Resumen"
                        hint="Opcional. Se ve en los listados."
                        error={errors.summary?.message}
                        {...register('summary', OPTIONAL_TEXT)}
                    />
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
                </Stack>
            </Card>
            <SeoCard form={form} kind="news" name="title" texts={['summary', 'body']} />
        </>
    );
}
