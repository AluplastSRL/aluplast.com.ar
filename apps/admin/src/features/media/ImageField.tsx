import { MEDIA_LIMITS, type MediaAdminResponse, type MediaKind } from '@repo/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/ui/Button.tsx';
import { FieldGroup, TextField } from '../../components/ui/fields.tsx';
import { Actions, Form, Row, Stack } from '../../components/ui/layout.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { Picture, ProgressBar, Thumbnail } from '../../components/ui/media.tsx';
import { ErrorMessage } from '../../components/ui/messages.tsx';
import { Hint } from '../../components/ui/text.tsx';
import { checkFile, describeLimits, mediaQuery, updateAltText, uploadMedia } from './media.api.ts';

const ALT_HINT = 'Diga qué se ve. La leen los buscadores y quienes no pueden ver la imagen.';

const toAltText = (text: string): string | null => (text.trim() === '' ? null : text.trim());

/** Small picture of a row, by its id. */
export function MediaThumbnail({ id }: { readonly id: string }) {
    const { data } = useQuery(mediaQuery({ id }));
    return data === undefined ? null : <Thumbnail url={data.url} />;
}

/** Picture of a form. It is uploaded here and its id is the value of the field. */
export function ImageField({
    label,
    hint,
    error,
    value,
    isDisabled,
    onChange
}: {
    readonly label: string;
    readonly hint?: string;
    readonly error?: string;
    readonly value: string | null;
    readonly isDisabled: boolean;
    readonly onChange: (id: string | null) => void;
}) {
    const [open, setOpen] = useState<'upload' | 'description' | null>(null);
    const current = useQuery({ ...mediaQuery({ id: value ?? '' }), enabled: value !== null });
    const media = value === null ? undefined : current.data;
    const close = () => setOpen(null);
    return (
        <FieldGroup label={label} hint={hint} error={error}>
            {value === null && isDisabled && <Hint>Sin imagen.</Hint>}
            {value !== null && <ErrorMessage error={current.error} />}
            {media !== undefined && (
                <>
                    <Picture url={media.url} alt={media.altText ?? media.originalName} />
                    <Hint>{media.altText ?? 'Sin descripción.'}</Hint>
                </>
            )}
            {!isDisabled && (
                <Row>
                    <Button variant="secondary" onClick={() => setOpen('upload')}>
                        {value === null ? 'Subir una imagen' : 'Cambiar'}
                    </Button>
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
                    kind="image"
                    title="Subir una imagen"
                    onClose={close}
                    onUploaded={({ id }) => {
                        onChange(id);
                        close();
                    }}
                />
            )}
            {open === 'description' && media !== undefined && (
                <DescriptionDialog media={media} onClose={close} />
            )}
        </FieldGroup>
    );
}

/** Sends one file and shows how much is left. Closing it cancels the upload. */
function UploadDialog({
    kind,
    title,
    onClose,
    onUploaded
}: {
    readonly kind: MediaKind;
    readonly title: string;
    readonly onClose: () => void;
    readonly onUploaded: (media: MediaAdminResponse) => void;
}) {
    const queryClient = useQueryClient();
    const [file, setFile] = useState<File | null>(null);
    const [altText, setAltText] = useState('');
    const [problem, setProblem] = useState<string | undefined>();
    const [progress, setProgress] = useState(0);
    const cancel = useRef<AbortController>(undefined);
    useEffect(() => () => cancel.current?.abort(), []);
    const upload = useMutation({
        mutationFn: (chosen: File) => {
            cancel.current = new AbortController();
            setProgress(0);
            return uploadMedia({
                file: chosen,
                kind,
                altText: toAltText(altText),
                onProgress: setProgress,
                signal: cancel.current.signal
            });
        },
        onSuccess: (media) => {
            if (cancel.current?.signal.aborted) return;
            queryClient.setQueryData(mediaQuery({ id: media.id }).queryKey, media);
            onUploaded(media);
        }
    });
    const send = (): void => {
        const reason = file === null ? 'Elija un archivo.' : checkFile({ file, kind });
        setProblem(reason ?? undefined);
        if (file !== null && reason === null) upload.mutate(file);
    };
    return (
        <Modal title={title} keepsOpenOutside onClose={onClose}>
            <Form isDisabled={upload.isPending} onSubmit={send}>
                <Stack>
                    <TextField
                        label="Archivo"
                        type="file"
                        accept={MEDIA_LIMITS[kind].mimeTypes.join(',')}
                        hint={describeLimits({ kind })}
                        error={problem}
                        onChange={({ target }) => {
                            setFile(target.files?.[0] ?? null);
                            setProblem(undefined);
                        }}
                    />
                    <TextField
                        label="Descripción"
                        hint={ALT_HINT}
                        maxLength={300}
                        value={altText}
                        onChange={({ target }) => setAltText(target.value)}
                    />
                    {upload.isPending && <ProgressBar label="Progreso" value={progress} />}
                    <ErrorMessage
                        error={upload.error}
                        overrides={{
                            validation_failed:
                                'El archivo está dañado o su contenido no es del formato que indica.',
                            unavailable: 'Todavía no se pueden subir archivos en este servidor.'
                        }}
                    />
                    <Actions>
                        <Button type="submit" isBusy={upload.isPending}>
                            Subir
                        </Button>
                    </Actions>
                </Stack>
            </Form>
        </Modal>
    );
}

/** Changes the text that describes a file that is already uploaded. */
function DescriptionDialog({
    media,
    onClose
}: {
    readonly media: MediaAdminResponse;
    readonly onClose: () => void;
}) {
    const queryClient = useQueryClient();
    const [altText, setAltText] = useState(media.altText ?? '');
    const save = useMutation({
        mutationFn: () => updateAltText({ id: media.id, altText: toAltText(altText) }),
        onSuccess: (saved) => {
            queryClient.setQueryData(mediaQuery({ id: saved.id }).queryKey, saved);
            onClose();
        }
    });
    return (
        <Modal
            title="Descripción de la imagen"
            description="Se guarda y se ve en los sitios de inmediato."
            isLocked={save.isPending}
            onClose={onClose}
        >
            <Form onSubmit={() => save.mutate()}>
                <Stack>
                    <TextField
                        label="Descripción"
                        hint={ALT_HINT}
                        maxLength={300}
                        value={altText}
                        onChange={({ target }) => setAltText(target.value)}
                    />
                    <ErrorMessage error={save.error} />
                    <Actions>
                        <Button type="submit" isBusy={save.isPending}>
                            Guardar la descripción
                        </Button>
                    </Actions>
                </Stack>
            </Form>
        </Modal>
    );
}
