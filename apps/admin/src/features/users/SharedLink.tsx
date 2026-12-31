import { useState } from 'react';
import { Button } from '../../components/ui/Button.tsx';
import { TextField } from '../../components/ui/fields.tsx';
import { Actions, Stack } from '../../components/ui/layout.tsx';
import { formatDateTime } from '../../lib/dates.ts';
import type { AccessLink } from './users.api.ts';

/** One-time link that the administrator sends by hand. */
export function SharedLink({
    link,
    onClose
}: {
    readonly link: AccessLink;
    readonly onClose: () => void;
}) {
    const [result, setResult] = useState<'copied' | 'failed' | null>(null);
    const copy = async (): Promise<void> => {
        try {
            await navigator.clipboard.writeText(link.url);
            setResult('copied');
        } catch {
            setResult('failed');
        }
    };
    return (
        <Stack>
            <p>
                Envíe este enlace solo a <strong>{link.name}</strong>. Quien lo tenga puede elegir
                la contraseña de la cuenta.
            </p>
            <TextField
                label="Enlace"
                readOnly
                value={link.url}
                onFocus={(event) => event.target.select()}
                hint={`Vence el ${formatDateTime({ value: link.expiresAt })}, sirve una sola vez y no se vuelve a mostrar.`}
            />
            <p role="status">
                {result === 'copied' && 'Enlace copiado.'}
                {result === 'failed' && 'No se pudo copiar. Selecciónelo y cópielo a mano.'}
            </p>
            <Actions>
                <Button variant="secondary" onClick={onClose}>
                    Listo
                </Button>
                <Button onClick={() => void copy()}>Copiar el enlace</Button>
            </Actions>
        </Stack>
    );
}
