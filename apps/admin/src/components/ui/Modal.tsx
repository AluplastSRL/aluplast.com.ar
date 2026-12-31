import { X } from 'lucide-react';
import { AlertDialog, Dialog } from 'radix-ui';
import { type ReactNode, useState } from 'react';
import type { ErrorOverrides } from '../../lib/api-error.ts';
import { Button, IconButton } from './Button.tsx';
import { ErrorMessage } from './messages.tsx';

const OVERLAY = 'fixed inset-0 z-40 bg-overlay';
const CONTENT =
    'fixed top-1/2 left-1/2 z-50 max-h-[90dvh] w-[calc(100vw-2rem)] max-w-window -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-window bg-surface p-gap shadow-window sm:p-card';

/**
 * Gives the focus back to what opened a window. Radix does it only for windows that have
 * their own trigger.
 */
function useReturnFocus() {
    const [opener] = useState(() => document.activeElement);
    return (event: Event): void => {
        event.preventDefault();
        const isUsable = opener instanceof HTMLElement && opener.isConnected;
        const target = isUsable ? opener : document.getElementById('contenido');
        target?.focus();
    };
}

/** Window over the page. It keeps the focus inside and closes with Escape. */
export function Modal({
    title,
    description,
    isLocked = false,
    keepsOpenOutside = false,
    hasChanges = false,
    onClose,
    children
}: {
    readonly title: string;
    readonly description?: string;
    /** Blocks closing while an action runs, so its result is not lost. */
    readonly isLocked?: boolean;
    /** For content that cannot be seen again: a click outside does not close it. */
    readonly keepsOpenOutside?: boolean;
    /** Asks before closing, because something was written and not saved. */
    readonly hasChanges?: boolean;
    readonly onClose: () => void;
    readonly children: ReactNode;
}) {
    const returnFocus = useReturnFocus();
    const [isAsking, setIsAsking] = useState(false);
    const close = (): void => {
        if (isLocked) return;
        if (hasChanges) setIsAsking(true);
        else onClose();
    };
    return (
        <Dialog.Root open onOpenChange={(open) => !open && close()}>
            <Dialog.Portal>
                <Dialog.Overlay className={OVERLAY} />
                <Dialog.Content
                    className={CONTENT}
                    onCloseAutoFocus={returnFocus}
                    onInteractOutside={(event) => keepsOpenOutside && event.preventDefault()}
                    {...(description === undefined ? { 'aria-describedby': undefined } : {})}
                >
                    <div className="mb-4 flex items-start justify-between gap-4">
                        <Dialog.Title className="font-strong text-section">{title}</Dialog.Title>
                        <Dialog.Close asChild>
                            <IconButton label="Cerrar" icon={X} />
                        </Dialog.Close>
                    </div>
                    {description !== undefined && (
                        <Dialog.Description className="mb-4 text-label text-muted">
                            {description}
                        </Dialog.Description>
                    )}
                    {children}
                    {isAsking && (
                        <ConfirmDialog
                            title="¿Cerrar sin guardar?"
                            description="Lo que escribió se va a perder."
                            confirmLabel="Cerrar sin guardar"
                            isDangerous
                            isBusy={false}
                            error={null}
                            onConfirm={onClose}
                            onClose={() => setIsAsking(false)}
                        />
                    )}
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}

/** Asks before an action. It stays open while the action runs and if it fails. */
export function ConfirmDialog({
    title,
    description,
    confirmLabel,
    isDangerous = false,
    isBusy,
    error,
    errorOverrides,
    onConfirm,
    onClose
}: {
    readonly title: string;
    readonly description: string;
    readonly confirmLabel: string;
    readonly isDangerous?: boolean;
    readonly isBusy: boolean;
    readonly error: unknown;
    readonly errorOverrides?: ErrorOverrides;
    readonly onConfirm: () => void;
    readonly onClose: () => void;
}) {
    const returnFocus = useReturnFocus();
    return (
        <AlertDialog.Root open onOpenChange={(open) => !open && !isBusy && onClose()}>
            <AlertDialog.Portal>
                <AlertDialog.Overlay className={OVERLAY} />
                <AlertDialog.Content className={CONTENT} onCloseAutoFocus={returnFocus}>
                    <AlertDialog.Title className="font-strong text-section">
                        {title}
                    </AlertDialog.Title>
                    <AlertDialog.Description className="mt-2 mb-4 text-label text-muted">
                        {description}
                    </AlertDialog.Description>
                    <ErrorMessage error={error} overrides={errorOverrides} />
                    <div className="mt-6 flex flex-wrap justify-end gap-3">
                        <AlertDialog.Cancel asChild>
                            <Button variant="secondary" disabled={isBusy}>
                                Cancelar
                            </Button>
                        </AlertDialog.Cancel>
                        <Button
                            variant={isDangerous ? 'danger' : 'primary'}
                            isBusy={isBusy}
                            onClick={onConfirm}
                        >
                            {confirmLabel}
                        </Button>
                    </div>
                </AlertDialog.Content>
            </AlertDialog.Portal>
        </AlertDialog.Root>
    );
}
