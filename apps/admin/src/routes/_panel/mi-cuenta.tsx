import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { useForm } from 'react-hook-form';
import { Button } from '../../components/ui/Button.tsx';
import { TextField } from '../../components/ui/fields.tsx';
import { Actions, Card, Stack } from '../../components/ui/layout.tsx';
import { ErrorMessage, useNotify } from '../../components/ui/messages.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { changePasswordFormSchema, PASSWORD_HINT } from '../../features/session/password-form.ts';
import { changePassword } from '../../features/session/session.ts';
import { ROLE_LABELS } from '../../lib/labels.ts';
import { pageTitle } from '../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/mi-cuenta')({
    head: () => pageTitle({ title: 'Mi cuenta' }),
    component: AccountPage
});

function AccountPage() {
    const { user } = Route.useRouteContext();
    const notify = useNotify();
    const { register, handleSubmit, formState, reset } = useForm({
        resolver: zodResolver(changePasswordFormSchema),
        defaultValues: { currentPassword: '', newPassword: '', confirmation: '' }
    });
    const { errors } = formState;
    const save = useMutation({
        mutationFn: changePassword,
        onSuccess: () => {
            reset();
            notify('La contraseña cambió. Se cerraron sus otras sesiones.');
        }
    });
    return (
        <>
            <PageHeader
                title="Mi cuenta"
                description={`${user.email}. ${ROLE_LABELS[user.role]}`}
            />
            <Card title="Cambiar la contraseña" isNarrow>
                <form
                    noValidate
                    onSubmit={handleSubmit(({ currentPassword, newPassword }) =>
                        save.mutate({ currentPassword, newPassword })
                    )}
                >
                    <Stack>
                        <TextField
                            label="Contraseña actual"
                            type="password"
                            autoComplete="current-password"
                            error={errors.currentPassword?.message}
                            {...register('currentPassword')}
                        />
                        <TextField
                            label="Contraseña nueva"
                            type="password"
                            autoComplete="new-password"
                            hint={PASSWORD_HINT}
                            error={errors.newPassword?.message}
                            {...register('newPassword')}
                        />
                        <TextField
                            label="Repetir la contraseña nueva"
                            type="password"
                            autoComplete="new-password"
                            error={errors.confirmation?.message}
                            {...register('confirmation')}
                        />
                        <ErrorMessage
                            error={save.error}
                            overrides={{
                                validation_failed: 'La contraseña actual no es correcta.'
                            }}
                        />
                        <Actions>
                            <Button type="submit" isBusy={save.isPending}>
                                Cambiar la contraseña
                            </Button>
                        </Actions>
                    </Stack>
                </form>
            </Card>
        </>
    );
}
