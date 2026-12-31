import { useMutation } from '@tanstack/react-query';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useForm, useWatch } from 'react-hook-form';
import { AccessCard } from '../../components/layout/AccessCard.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { PasswordField } from '../../components/ui/fields.tsx';
import { Stack } from '../../components/ui/layout.tsx';
import { ErrorMessage } from '../../components/ui/messages.tsx';
import { NewPasswordField } from '../../components/ui/NewPasswordField.tsx';
import { TextLink } from '../../components/ui/text.tsx';
import { newPasswordFormSchema } from '../../features/session/password-form.ts';
import { resetPassword } from '../../features/session/session.ts';
import { formResolver } from '../../lib/form-messages.ts';
import { pageTitle } from '../../lib/page-title.ts';

export const Route = createFileRoute('/_acceso/definir-contrasena')({
    head: () => pageTitle({ title: 'Elegir una contraseña' }),
    component: SetPasswordPage
});

const INVALID_LINK = 'El enlace venció o ya se usó. Pídale uno nuevo a un administrador.';

/** The token travels in the fragment of the address, which never reaches a server log. */
function SetPasswordPage() {
    const hash = useLocation({ select: (location) => location.hash });
    const token = new URLSearchParams(hash).get('token');
    if (token === null) {
        return (
            <AccessCard title="El enlace no es válido" description={INVALID_LINK}>
                <SignInLink />
            </AccessCard>
        );
    }
    // Another link opened in the same tab starts from zero.
    return <SetPasswordForm key={token} token={token} />;
}

function SetPasswordForm({ token }: { readonly token: string }) {
    const { queryClient } = Route.useRouteContext();
    const { register, handleSubmit, formState, control } = useForm({
        resolver: formResolver({ schema: newPasswordFormSchema }),
        defaultValues: { newPassword: '', confirmation: '' }
    });
    const newPassword = useWatch({ control, name: 'newPassword' });
    const save = useMutation({
        meta: { isPublic: true },
        mutationFn: (values: { readonly newPassword: string }) =>
            resetPassword({ token, newPassword: values.newPassword }),
        // The API closes the sessions of that user, which can be the one of this browser.
        onSuccess: () => queryClient.clear()
    });
    if (save.isSuccess) {
        return (
            <AccessCard
                title="La contraseña quedó guardada"
                description="Ya puede ingresar con su correo y la contraseña nueva."
            >
                <SignInLink />
            </AccessCard>
        );
    }
    return (
        <AccessCard title="Elegir una contraseña" description="Tiene que cumplir todas las reglas.">
            <form noValidate onSubmit={handleSubmit((values) => save.mutate(values))}>
                <Stack>
                    <NewPasswordField
                        label="Contraseña nueva"
                        value={newPassword}
                        error={formState.errors.newPassword?.message}
                        {...register('newPassword')}
                    />
                    <PasswordField
                        label="Repetir la contraseña"
                        autoComplete="new-password"
                        error={formState.errors.confirmation?.message}
                        {...register('confirmation')}
                    />
                    <ErrorMessage
                        error={save.error}
                        overrides={{ validation_failed: INVALID_LINK }}
                    />
                    <Button type="submit" isBusy={save.isPending}>
                        Guardar la contraseña
                    </Button>
                </Stack>
            </form>
        </AccessCard>
    );
}

function SignInLink() {
    return <TextLink to="/ingresar/">Ir al ingreso</TextLink>;
}
