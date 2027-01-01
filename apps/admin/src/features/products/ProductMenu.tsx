import { type CurrentUserResponse, type ProductAdminListItem, SITE_LABELS } from '@repo/schemas';
import { useNavigate } from '@tanstack/react-router';
import { Eye, Pencil } from 'lucide-react';
import { ActionsMenu } from '../../components/ui/ActionsMenu.tsx';
import type { ContentAction } from '../content/content.api.ts';
import { ACTION_ICONS, ACTION_LABELS, DANGEROUS_ACTIONS } from '../content/content-section.ts';
import { useHistoryAction } from '../content/RowMenu.tsx';
import { PRODUCT_ACTIONS } from './product-actions.ts';
import type { usePublicationAction } from './use-publication-action.tsx';

/** Everything that can be done with a product without opening it. */
export function ProductMenu({
    row,
    user,
    onStart,
    onPublication
}: {
    readonly row: ProductAdminListItem;
    readonly user: CurrentUserResponse;
    readonly onStart: (input: {
        readonly action: ContentAction;
        readonly row: ProductAdminListItem;
    }) => void;
    readonly onPublication: ReturnType<typeof usePublicationAction>['start'];
}) {
    const navigate = useNavigate();
    const historyOf = useHistoryAction({ user });
    const canWrite = row.deletedAt === null && user.permissions.includes('catalog:write');
    return (
        <ActionsMenu
            label={`Acciones de ${row.name}`}
            actions={[
                {
                    label: canWrite ? 'Editar' : 'Ver',
                    icon: canWrite ? Pencil : Eye,
                    onSelect: () =>
                        void navigate({ to: '/catalogo/productos/$id/', params: { id: row.id } })
                },
                ...(canWrite ? row.publications : []).map(({ site, status }) => {
                    const action = status === 'published' ? 'archive' : 'publish';
                    return {
                        label: `${ACTION_LABELS[action]} en ${SITE_LABELS[site]}`,
                        icon: ACTION_ICONS[action],
                        onSelect: () => onPublication({ product: row, site, action })
                    };
                }),
                ...historyOf(row),
                ...PRODUCT_ACTIONS.available({ row, user }).map((action) => ({
                    label: ACTION_LABELS[action],
                    icon: ACTION_ICONS[action],
                    isDangerous: DANGEROUS_ACTIONS.has(action),
                    onSelect: () => onStart({ action, row })
                }))
            ]}
        />
    );
}
