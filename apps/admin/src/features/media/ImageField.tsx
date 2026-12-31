import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '../../components/ui/Button.tsx';
import { FieldGroup } from '../../components/ui/fields.tsx';
import { Row } from '../../components/ui/layout.tsx';
import { Picture, Thumbnail } from '../../components/ui/media.tsx';
import { ErrorMessage } from '../../components/ui/messages.tsx';
import { Hint } from '../../components/ui/text.tsx';
import { mediaQuery } from './media.api.ts';
import { DescriptionDialog, UploadDialog } from './media-dialogs.tsx';

const IMAGE = ['image'] as const;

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
                    kinds={IMAGE}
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
