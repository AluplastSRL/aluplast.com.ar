import { zodResolver } from '@hookform/resolvers/zod';
import { signInSchema } from '@repo/schemas';
import { useMutation } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useForm } from 'react-hook-form';
import { AccessCard } from '../../components/layout/AccessCard.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { TextField } from '../../components/ui/fields.tsx';
import { ErrorMessage } from '../../components/ui/messages.tsx';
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
                <p role="status" className="rounded-lg bg-brand-soft p-4 text-sm">
                    Si el correo tiene una cuenta, recibirá un enlace para elegir una contraseña
                    nueva. Si no llega, pídale el enlace a un administrador.
                </p>
            ) : (
                <form
                    noValidate
                    onSubmit={handleSubmit((values) => ask.mutate(values))}
                    className="flex flex-col gap-4"
                >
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
                </form>
            )}
            <Link to="/ingresar/" className="mt-4 block text-center text-brand text-sm underline">
                Volver al ingreso
            </Link>
        </AccessCard>
    );
}
