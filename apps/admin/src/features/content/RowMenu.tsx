import type { CurrentUserResponse } from '@repo/schemas';
import { useNavigate } from '@tanstack/react-router';
import { Copy, Eye, History, Pencil, Star, StarOff } from 'lucide-react';
import { ActionsMenu, type MenuAction } from '../../components/ui/ActionsMenu.tsx';
import type { ContentAction, ContentRow } from './content.api.ts';
import {
    ACTION_ICONS,
    ACTION_LABELS,
    type ContentKind,
    contentActions,
    DANGEROUS_ACTIONS,
    isEditable
} from './content-section.ts';
import { useRowExtras } from './use-row-extras.ts';

/** History of one item, for who can see it. */
export function useHistoryAction({ user }: { readonly user: CurrentUserResponse }) {
    const navigate = useNavigate();
    return ({ id }: { readonly id: string }): readonly MenuAction[] =>
        user.permissions.includes('audit:read')
            ? [
                  {
                      label: 'Ver historial',
                      icon: History,
                      onSelect: () => void navigate({ to: '/auditoria/', search: { elemento: id } })
                  }
              ]
            : [];
}

/** Everything that can be done with a row without opening it. */
export function RowMenu<TRow extends ContentRow & { readonly isFeatured?: boolean }>({
    section,
    user,
    row,
    onStart
}: {
    readonly section: ContentKind<TRow>;
    readonly user: CurrentUserResponse;
    readonly row: TRow;
    /** Runs an action that may ask first. */
    readonly onStart: (input: { readonly action: ContentAction; readonly row: TRow }) => void;
}) {
    const navigate = useNavigate();
    const historyOf = useHistoryAction({ user });
    const extras = useRowExtras({ section });
    const { path, permissions, copy } = section;
    const isInTrash = row.deletedAt !== null;
    const canChange = !isInTrash && isEditable({ section, row });
    const { isFeatured } = row;
    const toItem = (action: ContentAction): MenuAction => ({
        label: ACTION_LABELS[action],
        icon: ACTION_ICONS[action],
        isDangerous: DANGEROUS_ACTIONS.has(action),
        onSelect: () => onStart({ action, row })
    });
    const states = contentActions({ row, user, permissions });
    return (
        <ActionsMenu
            label={`Acciones de ${row.name}`}
            actions={[
                {
                    label: canChange ? 'Editar' : 'Ver',
                    icon: canChange ? Pencil : Eye,
                    onSelect: () => void navigate({ to: `${path}$id/`, params: { id: row.id } })
                },
                ...states.filter((action) => !DANGEROUS_ACTIONS.has(action)).map(toItem),
                ...(canChange && isFeatured !== undefined
                    ? [
                          {
                              label: isFeatured ? 'Quitar de la portada' : 'Destacar en la portada',
                              icon: isFeatured ? StarOff : Star,
                              onSelect: () => extras.feature({ row, isFeatured: !isFeatured })
                          }
                      ]
                    : []),
                ...(canChange && copy !== undefined
                    ? [{ label: 'Duplicar', icon: Copy, onSelect: () => extras.copy(row) }]
                    : []),
                ...historyOf(row),
                ...states.filter((action) => DANGEROUS_ACTIONS.has(action)).map(toItem)
            ]}
        />
    );
}
