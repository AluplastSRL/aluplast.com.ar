import {
    type CurrentUserResponse,
    SITE_CONTENT_SCHEMAS,
    SITE_LABELS,
    type Site,
    type SiteContentAdminResponse,
    type SiteContentData,
    type SiteContentKey
} from '@repo/schemas';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { DefaultValues, FieldValues, Path } from 'react-hook-form';
import type { z } from 'zod';
import { Button } from '../../components/ui/Button.tsx';
import { Card, Form, SplitLayout, Stack } from '../../components/ui/layout.tsx';
import {
    ErrorMessage,
    ErrorState,
    LoadingState,
    useNotify
} from '../../components/ui/messages.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { Hint, TextLink } from '../../components/ui/text.tsx';
import { UnsavedChanges } from '../../components/ui/UnsavedChanges.tsx';
import { ApiRequestError } from '../../lib/api-error.ts';
import { formResolver } from '../../lib/form-messages.ts';
import { useSaveForm } from '../content/use-save-form.ts';
import { BLOCKS, type Block } from './blocks.tsx';
import { findBlock, replaceBlock, siteContentsQuery } from './sites.api.ts';

/** Edits one fixed block of one site. */
export function BlockPage({
    site,
    blockKey,
    user
}: {
    readonly site: Site;
    readonly blockKey: SiteContentKey;
    readonly user: CurrentUserResponse;
}) {
    const { data, error, refetch } = useQuery(siteContentsQuery({ site }));
    return (
        <>
            <PageHeader
                title={`${BLOCKS[blockKey].title}: ${SITE_LABELS[site]}`}
                description={BLOCKS[blockKey].description}
                back={<TextLink to="/sitios/">Volver a textos de los sitios</TextLink>}
            />
            {data === undefined && error === null && <LoadingState />}
            {data === undefined && error !== null && (
                <ErrorState error={error} onRetry={() => void refetch()} />
            )}
            {data !== undefined && (
                <KnownBlock
                    site={site}
                    blockKey={blockKey}
                    row={findBlock({ items: data, key: blockKey })}
                    isReadOnly={!user.permissions.includes('content:write')}
                />
            )}
        </>
    );
}

interface BlockProps {
    readonly site: Site;
    readonly row: SiteContentAdminResponse | null;
    readonly isReadOnly: boolean;
}

/** Joins a key with the shape that only that key has. */
function KnownBlock<TKey extends SiteContentKey>({
    blockKey,
    ...props
}: BlockProps & { readonly blockKey: TKey }) {
    const block: Block<SiteContentData[TKey]> = BLOCKS[blockKey];
    const schema = SITE_CONTENT_SCHEMAS[blockKey] as unknown as z.ZodType<
        SiteContentData[TKey],
        SiteContentData[TKey]
    >;
    return <BlockForm {...props} blockKey={blockKey} block={block} schema={schema} />;
}

function BlockForm<TValues extends FieldValues>({
    site,
    blockKey,
    block: { title, empty, Fields },
    schema,
    row,
    isReadOnly
}: BlockProps & {
    readonly blockKey: SiteContentKey;
    readonly block: Block<TValues>;
    readonly schema: z.ZodType<TValues, TValues>;
}) {
    const queryClient = useQueryClient();
    const notify = useNotify();
    const query = siteContentsQuery({ site });
    const fetchSaved = async () =>
        findBlock({
            items: await queryClient.fetchQuery({ ...query, staleTime: 0 }),
            key: blockKey
        });
    const { form, submit, isSaving, error } = useSaveForm<SiteContentAdminResponse, TValues>({
        row,
        resolver: formResolver({ schema }),
        toValues: (saved) => ({ ...empty, ...saved?.data }) as DefaultValues<TValues> & TValues,
        fields: Object.keys(empty) as Path<TValues>[],
        onCreate: async (data) => {
            // Somebody else may have filled it since this page was opened.
            if ((await fetchSaved()) !== null) {
                throw new ApiRequestError({ code: 'conflict', message: 'The block exists' });
            }
            return replaceBlock({ site, key: blockKey, data });
        },
        // The API replaces the whole block, so the rest is sent as it is saved now.
        onUpdate: async (changes) => {
            const saved = await fetchSaved();
            const data = { ...empty, ...saved?.data, ...changes };
            return replaceBlock({ site, key: blockKey, data });
        },
        onSaved: (saved) => {
            queryClient.setQueryData(query.queryKey, (items = []) => [
                ...items.filter(({ key }) => key !== blockKey),
                saved
            ]);
            notify(`Se guardó «${title}». Ya se ve en el sitio.`);
        }
    });
    const { isDirty } = form.formState;
    const isDisabled = isReadOnly || isSaving;
    return (
        <Form isDisabled={isDisabled} onSubmit={submit}>
            <SplitLayout
                aside={
                    <Card title="Guardar">
                        <Stack>
                            <Hint>
                                No tiene borrador: los cambios se ven en el sitio apenas se guardan.
                            </Hint>
                            <ErrorMessage
                                error={error}
                                overrides={{
                                    conflict:
                                        'Otra persona lo cargó mientras usted escribía. Lo que usted escribió sigue acá y lo demás es lo de la otra persona. Revíselo y guarde de nuevo.'
                                }}
                            />
                            {!isReadOnly && (
                                <Button
                                    type="submit"
                                    isBusy={isSaving}
                                    disabled={row !== null && !isDirty}
                                >
                                    Guardar y publicar cambios
                                </Button>
                            )}
                        </Stack>
                    </Card>
                }
            >
                <Fields site={site} form={form} isDisabled={isDisabled} />
            </SplitLayout>
            <UnsavedChanges isDirty={isDirty && !isReadOnly} />
        </Form>
    );
}
