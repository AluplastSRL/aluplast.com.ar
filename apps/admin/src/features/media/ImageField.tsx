import type { MediaKind } from '@repo/schemas';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Callout } from '../../components/ui/Badge.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { FieldGroup } from '../../components/ui/fields.tsx';
import { Row } from '../../components/ui/layout.tsx';
import { FilePicture, NoPicture, Picture, Thumbnail } from '../../components/ui/media.tsx';
import { ErrorMessage } from '../../components/ui/messages.tsx';
import { ExternalLink, Hint } from '../../components/ui/text.tsx';
import { mediaQuery } from './media.api.ts';
import { DescriptionDialog, UploadDialog, YoutubeDialog } from './media-dialogs.tsx';

type FieldKind = Exclude<MediaKind, 'document'>;

const MISSING_ALT = 'Falta la descripción de la foto. Cárguela con «Describir».';

const TEXTS: Readonly<Record<FieldKind, { readonly empty: string; readonly upload: string }>> = {
    image: { empty: 'Sin imagen.', upload: 'Subir una imagen' },
    video: { empty: 'Sin video.', upload: 'Subir un video' }
};

/** Small picture of a row, by its id. */
export function MediaThumbnail({ id }: { readonly id: string }) {
    const { data } = useQuery(mediaQuery({ id }));
    return data === undefined ? null : <Thumbnail url={data.url} />;
}

/** Picture of a row, or its place if there is none. */
export function RowPicture({ id }: { readonly id: string | null }) {
    return id === null ? <NoPicture /> : <MediaThumbnail id={id} />;
}

interface FileFieldProps {
    readonly label: string;
    readonly hint?: string;
    readonly error?: string;
    readonly value: string | null;
    readonly isDisabled: boolean;
    readonly onChange: (id: string | null) => void;
}

/** File of a form. It is uploaded here and its id is the value of the field. */
function FileField({
    kind,
    hasYoutube = false,
    label,
    hint,
    error,
    value,
    isDisabled,
    onChange
}: FileFieldProps & { readonly kind: FieldKind; readonly hasYoutube?: boolean }) {
    const [open, setOpen] = useState<'upload' | 'youtube' | 'description' | null>(null);
    const current = useQuery({ ...mediaQuery({ id: value ?? '' }), enabled: value !== null });
    const media = value === null ? undefined : current.data;
    const texts = TEXTS[kind];
    const close = () => setOpen(null);
    return (
        <FieldGroup label={label} hint={hint} error={error}>
            {value === null && isDisabled && <Hint>{texts.empty}</Hint>}
            {value !== null && <ErrorMessage error={current.error} />}
            {media?.kind === 'image' && (
                <>
                    <Picture url={media.url} alt={media.altText ?? media.originalName} />
                    {media.altText === null ? (
                        <Callout tone="warning">{MISSING_ALT}</Callout>
                    ) : (
                        <Hint>{media.altText}</Hint>
                    )}
                </>
            )}
            {media?.kind === 'video' && (
                <Row>
                    <FilePicture kind={media.kind} url={media.url} />
                    <ExternalLink href={media.url} isNewTab>
                        {media.altText ?? media.originalName}
                    </ExternalLink>
                </Row>
            )}
            {!isDisabled && (
                <Row>
                    <Button variant="secondary" onClick={() => setOpen('upload')}>
                        {value === null ? texts.upload : 'Cambiar'}
                    </Button>
                    {hasYoutube && (
                        <Button variant="secondary" onClick={() => setOpen('youtube')}>
                            Usar uno de YouTube
                        </Button>
                    )}
                    {media !== undefined && (
                        <Button variant="secondary" onClick={() => setOpen('description')}>
                            Describir
                        </Button>
                    )}
                    {value !== null && (
                        <Button variant="secondary" onClick={() => onChange(null)}>
                            Quitar
                        </Button>
                    )}
                </Row>
            )}
            {open === 'upload' && (
                <UploadDialog
                    kinds={[kind]}
                    title={texts.upload}
                    onClose={close}
                    onUploaded={({ id }) => {
                        onChange(id);
                        close();
                    }}
                />
            )}
            {open === 'youtube' && (
                <YoutubeDialog onClose={close} onAdded={({ id }) => onChange(id)} />
            )}
            {open === 'description' && media !== undefined && (
                <DescriptionDialog media={media} onClose={close} />
            )}
        </FieldGroup>
    );
}

/** Picture of a form. */
export function ImageField(props: FileFieldProps) {
    return <FileField {...props} kind="image" />;
}

/** Video of a form. `hasYoutube` also accepts one that is published there. */
export function VideoField(props: FileFieldProps & { readonly hasYoutube?: boolean }) {
    return <FileField {...props} kind="video" />;
}
