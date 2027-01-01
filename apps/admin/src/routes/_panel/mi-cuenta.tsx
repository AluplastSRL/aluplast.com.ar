import { useMutation } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '../../components/ui/Button.tsx';
import { PasswordField } from '../../components/ui/fields.tsx';
import { Actions, Card, Stack } from '../../components/ui/layout.tsx';
import { ErrorMessage, useNotify } from '../../components/ui/messages.tsx';
import { NewPasswordField } from '../../components/ui/NewPasswordField.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { changePasswordFormSchema } from '../../features/session/password-form.ts';
import { changePassword } from '../../features/session/session.ts';
import { formResolver } from '../../lib/form-messages.ts';
import { ROLE_LABELS } from '../../lib/labels.ts';
import { pageTitle } from '../../lib/page-title.ts';

export const Route = createFileRoute('/_panel/mi-cuenta')({
    head: () => pageTitle({ title: 'Mi cuenta' }),
    component: AccountPage
});

function AccountPage() {
    const { user } = Route.useRouteContext();
    const notify = useNotify();
    const { register, handleSubmit, formState, reset, control } = useForm({
        resolver: formResolver({ schema: changePasswordFormSchema }),
        defaultValues: { currentPassword: '', newPassword: '', confirmation: '' }
    });
    const { errors } = formState;
    const written = useWatch({ control, name: 'newPassword' });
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
                        <PasswordField
                            label="Contraseña actual"
                            autoComplete="current-password"
                            error={errors.currentPassword?.message}
                            {...register('currentPassword')}
                        />
                        <NewPasswordField
                            label="Contraseña nueva"
                            value={written}
                            error={errors.newPassword?.message}
                            {...register('newPassword')}
                        />
                        <PasswordField
                            label="Repetir la contraseña nueva"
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
