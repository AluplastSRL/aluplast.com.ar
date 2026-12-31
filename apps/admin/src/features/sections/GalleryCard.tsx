import type { MediaAdminResponse } from '@repo/schemas';
import { useQueryClient } from '@tanstack/react-query';
import { Captions, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, IconButton } from '../../components/ui/Button.tsx';
import { Card, Row, Stack } from '../../components/ui/layout.tsx';
import { FilePicture } from '../../components/ui/media.tsx';
import { useNotify } from '../../components/ui/messages.tsx';
import { SortableList } from '../../components/ui/SortableList.tsx';
import { ExternalLink, Hint } from '../../components/ui/text.tsx';
import { UnsavedChanges } from '../../components/ui/UnsavedChanges.tsx';
import type { ContentApi, ContentRow } from '../content/content.api.ts';
import { DraftActions } from '../content/DraftActions.tsx';
import { useListDraft } from '../content/use-list-draft.ts';
import { isUndescribed } from '../media/media.api.ts';
import { DescriptionDialog, UploadDialog, YoutubeDialog } from '../media/media-dialogs.tsx';

const KINDS = ['image', 'video'] as const;
const MAX_FILES = 60;

type GalleryRow = ContentRow & { readonly media?: MediaAdminResponse[] };

type Open =
    | { readonly kind: 'upload' | 'youtube' }
    | { readonly kind: 'description'; readonly media: MediaAdminResponse };

/** Photos and videos of a project or a news item. They are saved apart from its data. */
export function GalleryCard<TRow extends GalleryRow>({
    api,
    row,
    isReadOnly,
    onDirty
}: {
    readonly api: ContentApi<TRow>;
    readonly row: TRow;
    readonly isReadOnly: boolean;
    readonly onDirty: (isDirty: boolean) => void;
}) {
    const { id } = row;
    const queryClient = useQueryClient();
    const notify = useNotify();
    const detail = api.detailQuery({ id });
    const draft = useListDraft<TRow, string>({
        owner: row,
        isReadOnly,
        read: ({ media = [] }) => media.map((asset) => asset.id),
        fetchLatest: () => queryClient.fetchQuery({ ...detail, staleTime: 0 }),
        replace: (mediaIds) => api.replaceGallery({ id, mediaIds }),
        onSaved: (saved) => {
            queryClient.setQueryData(detail.queryKey, saved);
            void queryClient.invalidateQueries({ queryKey: api.key });
            notify('Se guardaron las fotos y los videos.');
        }
    });
    const { isDirty, change } = draft;
    useEffect(() => onDirty(isDirty), [isDirty, onDirty]);
    // Files added or described here, which the row does not have yet.
    const [recent, setRecent] = useState<ReadonlyMap<string, MediaAdminResponse>>(new Map());
    const [open, setOpen] = useState<Open | null>(null);
    const close = () => setOpen(null);
    const remember = (asset: MediaAdminResponse) =>
        setRecent((current) => new Map(current).set(asset.id, asset));
    const add = (asset: MediaAdminResponse): void => {
        remember(asset);
        // A video of YouTube is a single file, so it can be here already.
        change((ids) => (ids.includes(asset.id) ? ids : [...ids, asset.id]));
    };
    const isLocked = isReadOnly || draft.isSaving;
    const isFull = draft.items.length >= MAX_FILES;
    const hasTooMany = draft.items.length > MAX_FILES;
    return (
        <Card title="Fotos y videos">
            <Stack>
                <Hint>
                    El primero es la portada. Se guardan aparte de los demás datos. Las
                    descripciones se guardan en el momento.
                </Hint>
                {draft.items.length === 0 ? (
                    <Hint>Todavía no hay ninguno.</Hint>
                ) : (
                    <SortableList
                        label="Fotos y videos"
                        isDisabled={isLocked}
                        onSort={(ids) => change(() => ids)}
                        items={draft.items.map((mediaId) => {
                            const asset =
                                recent.get(mediaId) ??
                                row.media?.find((item) => item.id === mediaId);
                            const label = asset?.altText ?? asset?.originalName ?? 'Archivo';
                            return {
                                id: mediaId,
                                label,
                                picture: asset && <FilePicture kind={asset.kind} url={asset.url} />,
                                detail: asset && (
                                    <>
                                        {isUndescribed(asset) && 'Falta la descripción. '}
                                        <ExternalLink href={asset.url} isNewTab>
                                            Ver
                                        </ExternalLink>
                                    </>
                                ),
                                actions: isLocked ? undefined : (
                                    <>
                                        {asset !== undefined && (
                                            <IconButton
                                                label={`Describir ${label}`}
                                                icon={Captions}
                                                onClick={() =>
                                                    setOpen({ kind: 'description', media: asset })
                                                }
                                            />
                                        )}
                                        <IconButton
                                            label={`Quitar ${label}`}
                                            icon={Trash2}
                                            onClick={() =>
                                                change((ids) =>
                                                    ids.filter((other) => other !== mediaId)
                                                )
                                            }
                                        />
                                    </>
                                )
                            };
                        })}
                    />
                )}
                {!isReadOnly && (
                    <>
                        <Row>
                            <Button
                                variant="secondary"
                                disabled={isLocked || isFull}
                                onClick={() => setOpen({ kind: 'upload' })}
                            >
                                Subir fotos o videos
                            </Button>
                            <Button
                                variant="secondary"
                                disabled={isLocked || isFull}
                                onClick={() => setOpen({ kind: 'youtube' })}
                            >
                                Agregar de YouTube
                            </Button>
                        </Row>
                        {isFull && <Hint>{`Se pueden guardar hasta ${MAX_FILES} archivos.`}</Hint>}
                        <DraftActions
                            draft={draft}
                            isPublic={row.status === 'published'}
                            isBlocked={hasTooMany}
                        />
                    </>
                )}
            </Stack>
            {open?.kind === 'upload' && (
                <UploadDialog
                    title="Subir fotos o videos"
                    kinds={KINDS}
                    isMultiple
                    onClose={close}
                    onUploaded={add}
                />
            )}
            {open?.kind === 'youtube' && <YoutubeDialog onClose={close} onAdded={add} />}
            {open?.kind === 'description' && (
                <DescriptionDialog media={open.media} onSaved={remember} onClose={close} />
            )}
            <UnsavedChanges isDirty={isDirty} />
        </Card>
    );
}
