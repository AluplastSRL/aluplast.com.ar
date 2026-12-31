import { zodResolver } from '@hookform/resolvers/zod';
import { signInSchema } from '@repo/schemas';
import { useMutation } from '@tanstack/react-query';
import { createFileRoute, redirect, useRouter } from '@tanstack/react-router';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { AccessCard } from '../../components/layout/AccessCard.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { TextField } from '../../components/ui/fields.tsx';
import { Stack } from '../../components/ui/layout.tsx';
import { ErrorMessage } from '../../components/ui/messages.tsx';
import { FormFooter, TextLink } from '../../components/ui/text.tsx';
import { currentUserQuery, signIn } from '../../features/session/session.ts';
import { pageTitle } from '../../lib/page-title.ts';
import { safeReturnPath } from '../../lib/return-path.ts';

export const Route = createFileRoute('/_acceso/ingresar')({
    validateSearch: z.object({ volver: z.string().optional().catch(undefined) }),
    beforeLoad: async ({ context, search }) => {
        const user = await context.queryClient.fetchQuery(currentUserQuery);
        if (user !== null)
            throw redirect({ to: '/', href: safeReturnPath({ path: search.volver }) });
    },
    head: () => pageTitle({ title: 'Ingresar' }),
    component: SignInPage
});

function SignInPage() {
    const router = useRouter();
    const { queryClient } = Route.useRouteContext();
    const { register, handleSubmit, formState, resetField } = useForm({
        resolver: zodResolver(signInSchema),
        defaultValues: { email: '', password: '' }
    });
    const enter = useMutation({
        meta: { isPublic: true },
        mutationFn: signIn,
        // Nothing of a previous user can stay in memory. The guard of this page redirects.
        onSuccess: async () => {
            queryClient.clear();
            await router.invalidate();
        },
        onError: () => resetField('password')
    });
    return (
        <AccessCard title="Ingresar a la administración">
            <form noValidate onSubmit={handleSubmit((values) => enter.mutate(values))}>
                <Stack>
                    <TextField
                        label="Correo"
                        type="email"
                        autoComplete="username"
                        error={formState.errors.email?.message}
                        {...register('email')}
                    />
                    <TextField
                        label="Contraseña"
                        type="password"
                        autoComplete="current-password"
                        error={formState.errors.password?.message}
                        {...register('password')}
                    />
                    <ErrorMessage
                        error={enter.error}
                        overrides={{
                            unauthenticated: 'El correo o la contraseña no son correctos.'
                        }}
                    />
                    <Button type="submit" isBusy={enter.isPending}>
                        Ingresar
                    </Button>
                    <FormFooter>
                        <TextLink to="/recuperar/">Olvidé mi contraseña</TextLink>
                    </FormFooter>
                </Stack>
            </form>
        </AccessCard>
    );
}
