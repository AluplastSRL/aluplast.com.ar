import { USER_ROLES, type User, userRoleSchema } from '@repo/schemas';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { useState } from 'react';
import { Callout } from '../../components/ui/Badge.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { SelectField } from '../../components/ui/fields.tsx';
import { Actions, Stack } from '../../components/ui/layout.tsx';
import { ConfirmDialog, Modal } from '../../components/ui/Modal.tsx';
import { ErrorMessage, useNotify } from '../../components/ui/messages.tsx';
import { Hint } from '../../components/ui/text.tsx';
import type { ErrorOverrides } from '../../lib/api-error.ts';
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from '../../lib/labels.ts';
import { currentUserQuery } from '../session/session.ts';
import { SharedLink } from './SharedLink.tsx';
import {
    changeUserRole,
    createPasswordLink,
    renewInvitation,
    setUserAccess,
    USERS_KEY
} from './users.api.ts';

export interface UserAction {
    readonly kind: 'role' | 'enable' | 'disable' | 'invitation' | 'password';
    readonly user: User;
}

interface DialogProps {
    readonly user: User;
    readonly isSelf: boolean;
    readonly onClose: () => void;
}

const LAST_ADMIN: ErrorOverrides = {
    conflict: 'Tiene que quedar al menos un administrador activo.'
};
const CHANGED: ErrorOverrides = {
    conflict: 'El estado del usuario cambió. Actualice la página.'
};

/** Dialog of the action chosen for one user. */
export function UserActionDialog({
    action: { kind, user },
    isSelf,
    onClose
}: {
    readonly action: UserAction;
    readonly isSelf: boolean;
    readonly onClose: () => void;
}) {
    const props = { user, isSelf, onClose };
    if (kind === 'role') return <RoleDialog {...props} />;
    if (kind === 'enable' || kind === 'disable') {
        return <AccessDialog {...props} isEnabling={kind === 'enable'} />;
    }
    return <LinkDialog {...props} isInvitation={kind === 'invitation'} />;
}

/** Refreshes the list and, when users change themselves, their own session. */
function useRefresh({ isSelf }: { readonly isSelf: boolean }) {
    const queryClient = useQueryClient();
    const router = useRouter();
    return async (): Promise<void> => {
        await queryClient.invalidateQueries({ queryKey: USERS_KEY });
        if (!isSelf) return;
        await queryClient.invalidateQueries({ queryKey: currentUserQuery.queryKey });
        await router.invalidate();
    };
}

function RoleDialog({ user, isSelf, onClose }: DialogProps) {
    const [role, setRole] = useState(user.role);
    const refresh = useRefresh({ isSelf });
    const notify = useNotify();
    const change = useMutation({
        mutationFn: changeUserRole,
        onSuccess: () => {
            notify(`${user.name} ahora tiene el rol ${ROLE_LABELS[role]}.`);
            onClose();
            void refresh();
        }
    });
    return (
        <Modal title={`Rol de ${user.name}`} isLocked={change.isPending} onClose={onClose}>
            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    change.mutate({ id: user.id, role });
                }}
            >
                <Stack>
                    <SelectField
                        label="Rol"
                        hint={ROLE_DESCRIPTIONS[role]}
                        value={role}
                        onChange={(event) => setRole(userRoleSchema.parse(event.target.value))}
                    >
                        {USER_ROLES.map((value) => (
                            <option key={value} value={value}>
                                {ROLE_LABELS[value]}
                            </option>
                        ))}
                    </SelectField>
                    {isSelf && role !== user.role && (
                        <Callout tone="warning">
                            Está cambiando su propio rol. Al guardar puede perder el acceso a esta
                            sección.
                        </Callout>
                    )}
                    <ErrorMessage error={change.error} overrides={LAST_ADMIN} />
                    <Actions>
                        <Button variant="secondary" disabled={change.isPending} onClick={onClose}>
                            Cancelar
                        </Button>
                        <Button
                            type="submit"
                            disabled={role === user.role}
                            isBusy={change.isPending}
                        >
                            Guardar
                        </Button>
                    </Actions>
                </Stack>
            </form>
        </Modal>
    );
}

function AccessDialog({
    user,
    isSelf,
    isEnabling,
    onClose
}: DialogProps & { readonly isEnabling: boolean }) {
    const refresh = useRefresh({ isSelf });
    const notify = useNotify();
    const change = useMutation({
        mutationFn: setUserAccess,
        onSuccess: () => {
            notify(isEnabling ? `${user.name} quedó activo.` : `${user.name} quedó desactivado.`);
            onClose();
            void refresh();
        }
    });
    const consequence = isSelf
        ? 'Es su propia cuenta: se cerrará su sesión y no podrá volver a ingresar.'
        : 'Se cerrarán sus sesiones y no podrá ingresar hasta que lo active de nuevo.';
    return (
        <ConfirmDialog
            title={isEnabling ? `¿Activar a ${user.name}?` : `¿Desactivar a ${user.name}?`}
            description={
                isEnabling
                    ? 'Podrá ingresar de nuevo. Si nunca eligió su contraseña, genere otra invitación.'
                    : consequence
            }
            confirmLabel={isEnabling ? 'Activar' : 'Desactivar'}
            isDangerous={!isEnabling}
            isBusy={change.isPending}
            error={change.error}
            errorOverrides={LAST_ADMIN}
            onConfirm={() => change.mutate({ id: user.id, isEnabled: isEnabling })}
            onClose={onClose}
        />
    );
}

function LinkDialog({
    user,
    isInvitation,
    onClose
}: DialogProps & { readonly isInvitation: boolean }) {
    const create = useMutation({ mutationFn: isInvitation ? renewInvitation : createPasswordLink });
    const title = isInvitation ? 'Generar otra invitación' : 'Generar enlace de contraseña';
    return (
        <Modal
            title={title}
            isLocked={create.isPending}
            keepsOpenOutside={create.data !== undefined}
            onClose={onClose}
        >
            {create.data !== undefined ? (
                <SharedLink link={create.data} onClose={onClose} />
            ) : (
                <Stack>
                    <Hint>
                        {isInvitation
                            ? `Los enlaces anteriores de ${user.name} dejarán de servir.`
                            : `${user.name} podrá elegir una contraseña nueva. La actual sirve hasta que lo haga, y los enlaces anteriores dejarán de servir.`}
                    </Hint>
                    <ErrorMessage error={create.error} overrides={CHANGED} />
                    <Actions>
                        <Button variant="secondary" disabled={create.isPending} onClick={onClose}>
                            Cancelar
                        </Button>
                        <Button
                            isBusy={create.isPending}
                            onClick={() => create.mutate({ id: user.id })}
                        >
                            Generar el enlace
                        </Button>
                    </Actions>
                </Stack>
            )}
        </Modal>
    );
}
