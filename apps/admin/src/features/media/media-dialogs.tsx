import { MEDIA_LIMITS, type MediaAdminResponse, type MediaKind } from '@repo/schemas';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/ui/Button.tsx';
import { TextField } from '../../components/ui/fields.tsx';
import { Actions, Form, Stack } from '../../components/ui/layout.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { Picture, ProgressBar } from '../../components/ui/media.tsx';
import { ErrorMessage } from '../../components/ui/messages.tsx';
import { Hint } from '../../components/ui/text.tsx';
import { toYoutubeId } from '../../lib/youtube.ts';
import {
    addYoutubeVideo,
    checkFile,
    describeLimits,
    kindOf,
    mediaQuery,
    updateAltText,
    uploadMedia
} from './media.api.ts';

const ALT_HINT = 'Diga qué se ve. La leen los buscadores y quienes no pueden ver la imagen.';

interface ChosenFile {
    readonly file: File;
    readonly altText: string;
}

/** Shows a file before it is sent, so it can be described. */
function ChosenPicture({ file }: { readonly file: File }) {
    const [url, setUrl] = useState<string | null>(null);
    useEffect(() => {
        const address = URL.createObjectURL(file);
        setUrl(address);
        return () => URL.revokeObjectURL(address);
    }, [file]);
    return url === null ? null : <Picture url={url} alt="" />;
}

const toAltText = (text: string): string | null => (text.trim() === '' ? null : text.trim());

/** Sends files, one after another, and shows how much is left. Closing it cancels the rest. */
export function UploadDialog({
    kinds,
    title,
    isMultiple = false,
    onClose,
    onUploaded
}: {
    readonly kinds: readonly MediaKind[];
    readonly title: string;
    readonly isMultiple?: boolean;
    /** Called when closing it by hand, and by `onUploaded` when nothing is left. */
    readonly onClose: () => void;
    /** Receives each file as soon as it is ready. */
    readonly onUploaded: (media: MediaAdminResponse) => void;
}) {
    const queryClient = useQueryClient();
    const [files, setFiles] = useState<readonly ChosenFile[]>([]);
    const [isSent, setIsSent] = useState(false);
    const [problem, setProblem] = useState<string | undefined>();
    const [progress, setProgress] = useState(0);
    const cancel = useRef<AbortController>(undefined);
    useEffect(() => () => cancel.current?.abort(), []);
    const upload = useMutation({
        mutationFn: async (chosen: readonly ChosenFile[]) => {
            const controller = new AbortController();
            const { signal } = controller;
            cancel.current = controller;
            for (const [index, { file, altText }] of chosen.entries()) {
                setProgress(0);
                const media = await uploadMedia({
                    file,
                    kind: kindOf({ file, kinds }) ?? 'image',
                    altText: toAltText(altText),
                    onProgress: setProgress,
                    signal
                });
                if (signal.aborted) return;
                queryClient.setQueryData(mediaQuery({ id: media.id }).queryKey, media);
                // Trying again after a failure only sends the ones that are left.
                setFiles(chosen.slice(index + 1));
                onUploaded(media);
            }
            onClose();
        }
    });
    const send = (): void => {
        const reasons = files.flatMap(({ file }) => {
            const reason = checkFile({ file, kinds });
            if (reason === null) return [];
            return files.length === 1 ? reason : `${file.name}: ${reason}`;
        });
        const reason = files.length === 0 ? 'Elija un archivo.' : reasons[0];
        setProblem(reason);
        setIsSent(true);
        if (reason === undefined && !files.some(needsAltText)) upload.mutate(files);
    };
    const needsAltText = ({ file, altText }: ChosenFile): boolean =>
        kindOf({ file, kinds }) === 'image' && toAltText(altText) === null;
    return (
        <Modal
            title={title}
            keepsOpenOutside
            hasChanges={files.some(({ altText }) => altText.trim() !== '')}
            onClose={onClose}
        >
            <Form isDisabled={upload.isPending} onSubmit={send}>
                <Stack>
                    <TextField
                        label={isMultiple ? 'Archivos' : 'Archivo'}
                        type="file"
                        multiple={isMultiple}
                        accept={kinds.flatMap((kind) => MEDIA_LIMITS[kind].mimeTypes).join(',')}
                        hint={`${describeLimits({ kinds })}${isMultiple ? ' Puede elegir varios.' : ''}`}
                        error={problem}
                        onChange={({ target }) => {
                            setFiles(
                                [...(target.files ?? [])].map((file) => ({ file, altText: '' }))
                            );
                            setProblem(undefined);
                            setIsSent(false);
                            upload.reset();
                        }}
                    />
                    {files.length > 1 && (
                        <Hint>
                            {upload.isPending || upload.isError
                                ? `Faltan ${files.length} archivos.`
                                : `${files.length} archivos. Describa cada foto.`}
                        </Hint>
                    )}
                    {files.map((chosen, index) => {
                        const { file, altText } = chosen;
                        const isImage = kindOf({ file, kinds }) === 'image';
                        return (
                            // biome-ignore lint/suspicious/noArrayIndexKey: two can have the same name
                            <Stack key={`${index}-${file.name}`}>
                                {isImage && <ChosenPicture file={file} />}
                                <TextField
                                    label={
                                        files.length === 1
                                            ? 'Descripción'
                                            : `Descripción de ${file.name}`
                                    }
                                    hint={isImage ? ALT_HINT : 'Opcional. Diga qué muestra.'}
                                    maxLength={300}
                                    value={altText}
                                    error={
                                        isSent && needsAltText(chosen)
                                            ? 'Describa la foto para poder subirla.'
                                            : undefined
                                    }
                                    onChange={({ target }) =>
                                        setFiles(files.with(index, { file, altText: target.value }))
                                    }
                                />
                            </Stack>
                        );
                    })}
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

/** Links a video that is already on YouTube. */
export function YoutubeDialog({
    onClose,
    onAdded
}: {
    readonly onClose: () => void;
    readonly onAdded: (media: MediaAdminResponse) => void;
}) {
    const queryClient = useQueryClient();
    const [address, setAddress] = useState('');
    const [title, setTitle] = useState('');
    const [isSent, setIsSent] = useState(false);
    const videoId = toYoutubeId({ text: address });
    const add = useMutation({
        mutationFn: addYoutubeVideo,
        onSuccess: (media) => {
            queryClient.setQueryData(mediaQuery({ id: media.id }).queryKey, media);
            onAdded(media);
            onClose();
        }
    });
    const send = (): void => {
        setIsSent(true);
        if (videoId !== null && title.trim() !== '') add.mutate({ videoId, title: title.trim() });
    };
    return (
        <Modal
            title="Agregar un video de YouTube"
            isLocked={add.isPending}
            keepsOpenOutside
            onClose={onClose}
        >
            <Form isDisabled={add.isPending} onSubmit={send}>
                <Stack>
                    <TextField
                        label="Dirección del video"
                        hint="Cópiela de YouTube, por ejemplo https://youtu.be/…"
                        error={
                            isSent && videoId === null
                                ? 'No es la dirección de un video de YouTube.'
                                : undefined
                        }
                        value={address}
                        onChange={({ target }) => setAddress(target.value)}
                    />
                    <TextField
                        label="Título"
                        hint="Si el video ya se había agregado antes, conserva el título que tenía."
                        maxLength={255}
                        error={isSent && title.trim() === '' ? 'Complete este campo.' : undefined}
                        value={title}
                        onChange={({ target }) => setTitle(target.value)}
                    />
                    <ErrorMessage
                        error={add.error}
                        overrides={{
                            forbidden:
                                'Ese video está en la papelera. Pida a un administrador que lo agregue.'
                        }}
                    />
                    <Actions>
                        <Button type="submit" isBusy={add.isPending}>
                            Agregar
                        </Button>
                    </Actions>
                </Stack>
            </Form>
        </Modal>
    );
}

/** Changes the text that describes a file that is already uploaded. */
export function DescriptionDialog({
    media,
    onSaved,
    onClose
}: {
    readonly media: MediaAdminResponse;
    readonly onSaved?: (media: MediaAdminResponse) => void;
    readonly onClose: () => void;
}) {
    const queryClient = useQueryClient();
    const [altText, setAltText] = useState(media.altText ?? '');
    const [isSent, setIsSent] = useState(false);
    const save = useMutation({
        mutationFn: (text: string) => updateAltText({ id: media.id, altText: text }),
        onSuccess: (saved) => {
            queryClient.setQueryData(mediaQuery({ id: saved.id }).queryKey, saved);
            onSaved?.(saved);
            onClose();
        }
    });
    const text = toAltText(altText);
    const send = (): void => {
        setIsSent(true);
        if (text !== null) save.mutate(text);
    };
    return (
        <Modal
            title="Descripción del archivo"
            description="Se guarda y se ve en los sitios de inmediato."
            isLocked={save.isPending}
            onClose={onClose}
        >
            <Form onSubmit={send}>
                <Stack>
                    <TextField
                        label="Descripción"
                        hint={ALT_HINT}
                        maxLength={300}
                        error={isSent && text === null ? 'Complete este campo.' : undefined}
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
