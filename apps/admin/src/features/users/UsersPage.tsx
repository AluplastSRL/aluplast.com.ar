import { USER_ROLES, type User, type UserStatus, userRoleSchema } from '@repo/schemas';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ActionsMenu, type MenuAction } from '../../components/ui/ActionsMenu.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { DataTable } from '../../components/ui/DataTable.tsx';
import { SelectField } from '../../components/ui/fields.tsx';
import { ErrorMessage, ErrorState, LoadingState } from '../../components/ui/messages.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { Pagination } from '../../components/ui/Pagination.tsx';
import { SearchField } from '../../components/ui/SearchField.tsx';
import { formatDateTime } from '../../lib/dates.ts';
import { ROLE_LABELS, USER_STATUS_LABELS } from '../../lib/labels.ts';
import { InviteUserDialog } from './InviteUserDialog.tsx';
import { type UserAction, UserActionDialog } from './UserActionDialog.tsx';
import { type UserFilters, usersQuery } from './users.api.ts';

const STATUS_STYLES: Readonly<Record<UserStatus, string>> = {
    active: 'bg-emerald-50 text-emerald-800',
    invited: 'bg-amber-50 text-amber-900',
    disabled: 'bg-neutral-200 text-neutral-700'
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
        const role = { label: 'Cambiar el rol', onSelect: open('role') };
        if (user.status === 'disabled')
            return [role, { label: 'Activar', onSelect: open('enable') }];
        return [
            role,
            user.status === 'invited'
                ? { label: 'Generar otra invitación', onSelect: open('invitation') }
                : { label: 'Generar enlace de contraseña', onSelect: open('password') },
            { label: 'Desactivar', onSelect: open('disable'), isDangerous: true }
        ];
    };

    return (
        <>
            <PageHeader
                title="Usuarios"
                description="Personas que pueden ingresar a la administración."
                action={<Button onClick={() => setIsInviting(true)}>Invitar a un usuario</Button>}
            />
            <search className="mb-4 grid gap-4 sm:grid-cols-[1fr_14rem]">
                <SearchField
                    label="Buscar por nombre o correo"
                    value={filters.q ?? ''}
                    onSearch={(q) => onFilter({ role: filters.role, q: q === '' ? undefined : q })}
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
            </search>
            {users.data !== undefined && <ErrorMessage error={users.error} />}
            <div
                aria-busy={users.isFetching}
                className="mb-4 overflow-hidden rounded-xl border border-line bg-white"
            >
                {users.isPending && <LoadingState />}
                {users.isError && users.data === undefined && (
                    <ErrorState error={users.error} onRetry={() => void users.refetch()} />
                )}
                {users.data?.items.length === 0 && (
                    <p className="px-6 py-12 text-center text-muted">
                        No hay usuarios que coincidan con la búsqueda.
                    </p>
                )}
                {users.data !== undefined && users.data.items.length > 0 && (
                    <DataTable
                        caption="Usuarios"
                        rows={users.data.items}
                        columns={[
                            {
                                header: 'Nombre',
                                kind: 'title',
                                cell: ({ id, name }) =>
                                    id === currentUserId ? `${name} (usted)` : name
                            },
                            {
                                header: 'Correo',
                                cell: ({ email }) => <span className="break-all">{email}</span>
                            },
                            { header: 'Rol', cell: ({ role }) => ROLE_LABELS[role] },
                            {
                                header: 'Estado',
                                cell: ({ status }) => (
                                    <span
                                        className={`rounded-full px-2.5 py-1 font-medium text-xs ${STATUS_STYLES[status]}`}
                                    >
                                        {USER_STATUS_LABELS[status]}
                                    </span>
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
                )}
            </div>
            {users.data !== undefined && (
                <Pagination
                    page={users.data.page}
                    pageSize={users.data.pageSize}
                    total={users.data.total}
                    onChange={(page) => onFilter({ ...filters, page })}
                />
            )}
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
