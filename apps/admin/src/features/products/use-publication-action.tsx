import { SITE_LABELS, type Site } from '@repo/schemas';
import { useMutation } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { ConfirmDialog } from '../../components/ui/Modal.tsx';
import { useNotify } from '../../components/ui/messages.tsx';
import { describeError } from '../../lib/api-error.ts';
import { runPublicationAction, useStoreProduct } from './products.api.ts';

/** What can be done with a product in one site. */
export type PublicationAction = 'publish' | 'archive' | 'remove';

interface Target {
    readonly product: { readonly id: string; readonly name: string };
    readonly site: Site;
    readonly action: PublicationAction;
}

const DONE: Readonly<Record<PublicationAction, string>> = {
    publish: 'Se publicó en',
    archive: 'Se archivó en',
    remove: 'Se quitó de'
};

/**
 * Publishes, hides or takes a product out of a site. `start` runs the action, or asks first if
 * it hides or removes something. `dialog` has to be in the page.
 */
export function usePublicationAction({ onRemoved }: { readonly onRemoved?: () => void } = {}): {
    readonly start: (target: Target) => void;
    readonly isBusy: boolean;
    readonly dialog: ReactNode;
} {
    const store = useStoreProduct();
    const notify = useNotify();
    const [asking, setAsking] = useState<Target | null>(null);
    const run = useMutation({
        mutationFn: ({ product: { id }, site, action }: Target) =>
            runPublicationAction({ id, site, action }),
        onSuccess: (saved, { site, action }) => {
            if (action === 'remove') onRemoved?.();
            store(saved);
            setAsking(null);
            notify(`${DONE[action]} ${SITE_LABELS[site]}.`);
        },
        onError: (error, { action }) => {
            if (action === 'publish') notify(describeError({ error }));
        }
    });
    const start = (target: Target): void => {
        run.reset();
        if (target.action === 'publish') run.mutate(target);
        else setAsking(target);
    };
    const texts = (target: Target) => {
        const name = `«${target.product.name}»`;
        const label = SITE_LABELS[target.site];
        return target.action === 'archive'
            ? {
                  title: `¿Archivar ${name} en ${label}?`,
                  description: 'Deja de verse en ese sitio. Se puede volver a publicar.',
                  confirmLabel: 'Archivar'
              }
            : {
                  title: `¿Quitar ${name} de ${label}?`,
                  description:
                      'Se borran su dirección, sus categorías y sus datos para buscadores en ese sitio. Si la página ya se había publicado, las redirecciones que llegan a ella dejan de funcionar.',
                  confirmLabel: 'Quitar'
              };
    };
    return {
        start,
        isBusy: run.isPending,
        dialog: asking !== null && (
            <ConfirmDialog
                {...texts(asking)}
                isDangerous={asking.action === 'remove'}
                isBusy={run.isPending}
                error={run.error}
                onConfirm={() => run.mutate(asking)}
                onClose={() => setAsking(null)}
            />
        )
    };
}
