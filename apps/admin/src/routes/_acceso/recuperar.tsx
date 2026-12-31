import { zodResolver } from '@hookform/resolvers/zod';
import { signInSchema } from '@repo/schemas';
import { useMutation } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { useForm } from 'react-hook-form';
import { AccessCard } from '../../components/layout/AccessCard.tsx';
import { Callout } from '../../components/ui/Badge.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { TextField } from '../../components/ui/fields.tsx';
import { Stack } from '../../components/ui/layout.tsx';
import { ErrorMessage } from '../../components/ui/messages.tsx';
import { FormFooter, TextLink } from '../../components/ui/text.tsx';
import { requestPasswordReset } from '../../features/session/session.ts';
import { pageTitle } from '../../lib/page-title.ts';

export const Route = createFileRoute('/_acceso/recuperar')({
    head: () => pageTitle({ title: 'Recuperar la contraseña' }),
    component: RecoverPage
});

const schema = signInSchema.pick({ email: true });

function RecoverPage() {
    const { register, handleSubmit, formState } = useForm({
        resolver: zodResolver(schema),
        defaultValues: { email: '' }
    });
    const ask = useMutation({ mutationFn: requestPasswordReset });
    return (
        <AccessCard
            title="Recuperar la contraseña"
            description="Escriba el correo con el que ingresa a la administración."
        >
            {ask.isSuccess ? (
                <Callout tone="info" role="status">
                    Si el correo tiene una cuenta, recibirá un enlace para elegir una contraseña
                    nueva. Si no llega, pídale el enlace a un administrador.
                </Callout>
            ) : (
                <form noValidate onSubmit={handleSubmit((values) => ask.mutate(values))}>
                    <Stack>
                        <TextField
                            label="Correo"
                            type="email"
                            autoComplete="username"
                            error={formState.errors.email?.message}
                            {...register('email')}
                        />
                        <ErrorMessage error={ask.error} />
                        <Button type="submit" isBusy={ask.isPending}>
                            Pedir el enlace
                        </Button>
                    </Stack>
                </form>
            )}
            <FormFooter>
                <TextLink to="/ingresar/">Volver al ingreso</TextLink>
            </FormFooter>
        </AccessCard>
    );
}
