import { Toast } from 'radix-ui';
import { createContext, type ReactNode, useCallback, useContext, useState } from 'react';
import { describeError, type ErrorOverrides } from '../../lib/api-error.ts';
import { Callout } from './Badge.tsx';
import { Button } from './Button.tsx';

/** Error of an action, next to what caused it. It renders nothing without an error. */
export function ErrorMessage({
    error,
    overrides
}: {
    readonly error: unknown;
    readonly overrides?: ErrorOverrides;
}) {
    if (error === null || error === undefined) return null;
    return (
        <Callout tone="danger" role="alert">
            {describeError({ error, overrides })}
        </Callout>
    );
}

/** Failure of a whole page or list, with a way to try again. */
export function ErrorState({
    error,
    overrides,
    onRetry
}: {
    readonly error: unknown;
    readonly overrides?: ErrorOverrides;
    readonly onRetry?: () => void;
}) {
    return (
        <div role="alert" className="flex flex-col items-center gap-4 px-card py-12 text-center">
            <p>{describeError({ error, overrides })}</p>
            {onRetry !== undefined && (
                <Button variant="secondary" onClick={onRetry}>
                    Intentar de nuevo
                </Button>
            )}
        </div>
    );
}

/** Text shown while something loads. */
export function LoadingState() {
    return (
        <p role="status" className="px-card py-12 text-center text-muted">
            Cargando…
        </p>
    );
}

const NotifyContext = createContext<(text: string) => void>(() => {});

/** Shows a short confirmation that disappears by itself. */
export const useNotify = () => useContext(NotifyContext);

/** Keeps the confirmations of the panel. */
export function NotificationsProvider({ children }: { readonly children: ReactNode }) {
    const [items, setItems] = useState<readonly { readonly id: number; readonly text: string }[]>(
        []
    );
    const notify = useCallback((text: string) => {
        setItems((current) => [...current, { id: (current.at(-1)?.id ?? 0) + 1, text }]);
    }, []);
    return (
        <NotifyContext.Provider value={notify}>
            <Toast.Provider label="Aviso" duration={6000}>
                {children}
                {items.map(({ id, text }) => (
                    <Toast.Root
                        key={id}
                        onOpenChange={(open) => {
                            if (!open) setItems((all) => all.filter((item) => item.id !== id));
                        }}
                        className="rounded-control bg-toast px-4 py-3 text-label text-on-toast shadow-floating"
                    >
                        <Toast.Description>{text}</Toast.Description>
                    </Toast.Root>
                ))}
                <Toast.Viewport
                    label="Avisos ({hotkey})"
                    className="fixed right-4 bottom-4 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2"
                />
            </Toast.Provider>
        </NotifyContext.Provider>
    );
}
