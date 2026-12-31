import { type QueryKey, useMutation, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { ConfirmDialog } from '../../components/ui/Modal.tsx';
import { useNotify } from '../../components/ui/messages.tsx';
import { describeError, type ErrorOverrides } from '../../lib/api-error.ts';
import type { ContentAction } from './content.api.ts';
import { ACTION_LABELS, DANGEROUS_ACTIONS } from './content-section.ts';

const DONE: Readonly<Record<ContentAction, string>> = {
    publish: 'Se publicó',
    archive: 'Se archivó',
    trash: 'Se envió a la papelera',
    restore: 'Se restauró, sin publicar,',
    purge: 'Se borró definitivamente'
};

const NEEDS_CONFIRMATION: ReadonlySet<ContentAction> = new Set(['archive', 'trash', 'purge']);

const OVERRIDES: Partial<Readonly<Record<ContentAction, ErrorOverrides>>> = {
    purge: { conflict: 'No se puede borrar porque todavía se usa en otra parte.' }
};

/** What the actions need to know of a kind of content. */
export interface ActionTarget {
    readonly api: {
        readonly key: QueryKey;
        readonly detailQuery: (input: { readonly id: string }) => { readonly queryKey: QueryKey };
        readonly run: (input: {
            readonly id: string;
            readonly action: ContentAction;
        }) => Promise<void>;
    };
    readonly texts: { readonly one: string; readonly hiding: string };
}

/**
 * Publishes, archives, deletes and restores. `start` runs the action, or asks first if it
 * hides or removes something. `dialog` has to be in the page.
 */
export function useContentAction<TRow extends { readonly id: string; readonly name: string }>({
    section,
    onDone
}: {
    readonly section: ActionTarget;
    readonly onDone?: (action: ContentAction) => void;
}): {
    readonly start: (input: { readonly action: ContentAction; readonly row: TRow }) => void;
    readonly isBusy: boolean;
    readonly dialog: ReactNode;
} {
    const { api, texts } = section;
    const queryClient = useQueryClient();
    const notify = useNotify();
    const [pending, setPending] = useState<{ action: ContentAction; row: TRow } | null>(null);
    const change = useMutation({
        mutationFn: ({ action, row }: { readonly action: ContentAction; readonly row: TRow }) =>
            api.run({ id: row.id, action }),
        onSuccess: (_, { action, row }) => {
            setPending(null);
            notify(`${DONE[action]} ${texts.one} «${row.name}».`);
            if (action === 'purge') {
                queryClient.removeQueries({ queryKey: api.detailQuery({ id: row.id }).queryKey });
            }
            onDone?.(action);
        },
        onError: (error, { action }) => {
            if (NEEDS_CONFIRMATION.has(action)) return;
            notify(describeError({ error, overrides: OVERRIDES[action] }));
        },
        onSettled: () => void queryClient.invalidateQueries({ queryKey: api.key })
    });
    const start = (input: { readonly action: ContentAction; readonly row: TRow }): void => {
        change.reset();
        if (NEEDS_CONFIRMATION.has(input.action)) setPending(input);
        else change.mutate(input);
    };
    const explain = ({ action }: { readonly action: ContentAction }): string => {
        if (action === 'archive') return `${texts.hiding} Se puede volver a publicar.`;
        if (action === 'trash')
            return `${texts.hiding} Queda en la papelera y un administrador puede recuperar lo eliminado.`;
        return 'No se puede deshacer.';
    };
    return {
        start,
        isBusy: change.isPending,
        dialog: pending !== null && (
            <ConfirmDialog
                title={`¿${ACTION_LABELS[pending.action]} ${texts.one} «${pending.row.name}»?`}
                description={explain(pending)}
                confirmLabel={ACTION_LABELS[pending.action]}
                isDangerous={DANGEROUS_ACTIONS.has(pending.action)}
                isBusy={change.isPending}
                error={change.error}
                errorOverrides={OVERRIDES[pending.action]}
                onConfirm={() => change.mutate(pending)}
                onClose={() => setPending(null)}
            />
        )
    };
}
