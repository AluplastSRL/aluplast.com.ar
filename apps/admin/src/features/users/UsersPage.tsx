import { USER_ROLES, type User, type UserStatus, userRoleSchema } from '@repo/schemas';
import { useQuery } from '@tanstack/react-query';
import { KeyRound, Link, UserCheck, UserCog, UserPlus, UserX } from 'lucide-react';
import { useState } from 'react';
import { ActionsMenu, type MenuAction } from '../../components/ui/ActionsMenu.tsx';
import { Badge, type Tone } from '../../components/ui/Badge.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { SelectField } from '../../components/ui/fields.tsx';
import { ListPanel } from '../../components/ui/ListPanel.tsx';
import { FilterBar, Stack } from '../../components/ui/layout.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { SearchField } from '../../components/ui/SearchField.tsx';
import { Unbroken } from '../../components/ui/text.tsx';
import { formatDateTime } from '../../lib/dates.ts';
import { ROLE_LABELS, USER_STATUS_LABELS } from '../../lib/labels.ts';
import { InviteUserDialog } from './InviteUserDialog.tsx';
import { type UserAction, UserActionDialog } from './UserActionDialog.tsx';
import { type UserFilters, usersQuery } from './users.api.ts';

const STATUS_TONES: Readonly<Record<UserStatus, Tone>> = {
    active: 'success',
    invited: 'warning',
    disabled: 'neutral'
};

/** People who can use the panel, with their role and access. */
export function UsersPage({
    filters,
    currentUserId,
    onFilter
}: {
    readonly filters: UserFilters;
    readonly currentUserId: string;
    readonly onFilter: (filters: UserFilters) => void;
}) {
    const users = useQuery(usersQuery({ filters }));
    const [isInviting, setIsInviting] = useState(false);
    const [action, setAction] = useState<UserAction | null>(null);

    const actionsOf = (user: User): MenuAction[] => {
        const open = (kind: UserAction['kind']) => () => setAction({ kind, user });
        const role = { label: 'Cambiar el rol', icon: UserCog, onSelect: open('role') };
        if (user.status === 'disabled')
            return [role, { label: 'Activar', icon: UserCheck, onSelect: open('enable') }];
        return [
            role,
            user.status === 'invited'
                ? { label: 'Generar otra invitación', icon: Link, onSelect: open('invitation') }
                : {
                      label: 'Generar enlace de contraseña',
                      icon: KeyRound,
                      onSelect: open('password')
                  },
            { label: 'Desactivar', icon: UserX, onSelect: open('disable'), isDangerous: true }
        ];
    };

    return (
        <>
            <PageHeader
                title="Usuarios"
                description="Personas que pueden ingresar a la administración."
                action={
                    <Button icon={UserPlus} onClick={() => setIsInviting(true)}>
                        Invitar a un usuario
                    </Button>
                }
            />
            <Stack>
                <FilterBar>
                    <SearchField
                        label="Buscar por nombre o correo"
                        value={filters.q ?? ''}
                        onSearch={(q) =>
                            onFilter({ role: filters.role, q: q === '' ? undefined : q })
                        }
                    />
                    <SelectField
                        label="Rol"
                        value={filters.role ?? ''}
                        onChange={(event) =>
                            onFilter({
                                q: filters.q,
                                role: userRoleSchema.safeParse(event.target.value).data
                            })
                        }
                    >
                        <option value="">Todos</option>
                        {USER_ROLES.map((role) => (
                            <option key={role} value={role}>
                                {ROLE_LABELS[role]}
                            </option>
                        ))}
                    </SelectField>
                </FilterBar>
                <ListPanel
                    caption="Usuarios"
                    query={users}
                    emptyText="No hay usuarios que coincidan con la búsqueda."
                    onPage={(page) => onFilter({ ...filters, page })}
                    columns={[
                        {
                            header: 'Nombre',
                            kind: 'title',
                            cell: ({ id, name }) =>
                                id === currentUserId ? `${name} (usted)` : name
                        },
                        {
                            header: 'Correo',
                            cell: ({ email }) => <Unbroken>{email}</Unbroken>
                        },
                        { header: 'Rol', cell: ({ role }) => ROLE_LABELS[role] },
                        {
                            header: 'Estado',
                            cell: ({ status }) => (
                                <Badge tone={STATUS_TONES[status]}>
                                    {USER_STATUS_LABELS[status]}
                                </Badge>
                            )
                        },
                        {
                            header: 'Alta',
                            cell: ({ createdAt }) => formatDateTime({ value: createdAt })
                        },
                        {
                            header: 'Acciones',
                            kind: 'actions',
                            cell: (user) => (
                                <ActionsMenu
                                    label={`Acciones de ${user.name}`}
                                    actions={actionsOf(user)}
                                />
                            )
                        }
                    ]}
                />
            </Stack>
            {isInviting && <InviteUserDialog onClose={() => setIsInviting(false)} />}
            {action !== null && (
                <UserActionDialog
                    action={action}
                    isSelf={action.user.id === currentUserId}
                    onClose={() => setAction(null)}
                />
            )}
        </>
    );
}
