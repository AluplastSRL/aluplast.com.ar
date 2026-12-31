import { zodResolver } from '@hookform/resolvers/zod';
import { USER_ROLES, type UserInvite, userInviteSchema } from '@repo/schemas';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '../../components/ui/Button.tsx';
import { SelectField, TextField } from '../../components/ui/fields.tsx';
import { Actions, Stack } from '../../components/ui/layout.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { ErrorMessage } from '../../components/ui/messages.tsx';
import { applyFieldErrors } from '../../lib/form-errors.ts';
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from '../../lib/labels.ts';
import { SharedLink } from './SharedLink.tsx';
import { inviteUser, USERS_KEY } from './users.api.ts';

/** Creates a user and shows the link to choose the password. */
export function InviteUserDialog({ onClose }: { readonly onClose: () => void }) {
    const queryClient = useQueryClient();
    const { register, handleSubmit, formState, control, setError } = useForm<UserInvite>({
        resolver: zodResolver(userInviteSchema),
        defaultValues: { name: '', email: '', role: 'comercial' }
    });
    const role = useWatch({ control, name: 'role' });
    const { errors } = formState;
    const invite = useMutation({
        mutationFn: inviteUser,
        onSuccess: () => void queryClient.invalidateQueries({ queryKey: USERS_KEY }),
        onError: (error) =>
            void applyFieldErrors({ error, fields: ['name', 'email', 'role'], setError })
    });
    return (
        <Modal
            title="Invitar a un usuario"
            isLocked={invite.isPending}
            keepsOpenOutside
            onClose={onClose}
        >
            {invite.data !== undefined ? (
                <SharedLink link={invite.data} onClose={onClose} />
            ) : (
                <form noValidate onSubmit={handleSubmit((values) => invite.mutate(values))}>
                    <Stack>
                        <TextField
                            label="Nombre"
                            autoComplete="off"
                            error={errors.name?.message}
                            {...register('name')}
                        />
                        <TextField
                            label="Correo"
                            type="email"
                            autoComplete="off"
                            error={errors.email?.message}
                            {...register('email')}
                        />
                        <SelectField
                            label="Rol"
                            hint={ROLE_DESCRIPTIONS[role]}
                            error={errors.role?.message}
                            {...register('role')}
                        >
                            {USER_ROLES.map((value) => (
                                <option key={value} value={value}>
                                    {ROLE_LABELS[value]}
                                </option>
                            ))}
                        </SelectField>
                        <ErrorMessage
                            error={invite.error}
                            overrides={{ conflict: 'Ya hay un usuario con ese correo.' }}
                        />
                        <Actions>
                            <Button
                                variant="secondary"
                                disabled={invite.isPending}
                                onClick={onClose}
                            >
                                Cancelar
                            </Button>
                            <Button type="submit" isBusy={invite.isPending}>
                                Crear la invitación
                            </Button>
                        </Actions>
                    </Stack>
                </form>
            )}
        </Modal>
    );
}
