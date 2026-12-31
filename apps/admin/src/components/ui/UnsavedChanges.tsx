import { useBlocker } from '@tanstack/react-router';
import { ConfirmDialog } from './Modal.tsx';

/** Asks before leaving a page with something written and not saved. */
export function UnsavedChanges({ isDirty }: { readonly isDirty: boolean }) {
    const { status, proceed, reset } = useBlocker({
        // A session that ended cannot save anything, so it does not wait for an answer.
        shouldBlockFn: ({ current, next }) =>
            isDirty && next.pathname !== current.pathname && next.pathname !== '/ingresar/',
        enableBeforeUnload: () => isDirty,
        withResolver: true
    });
    if (status !== 'blocked') return null;
    return (
        <ConfirmDialog
            title="¿Salir sin guardar?"
            description="Lo que escribió se va a perder."
            confirmLabel="Salir sin guardar"
            isDangerous
            isBusy={false}
            error={null}
            onConfirm={proceed}
            onClose={reset}
        />
    );
}
