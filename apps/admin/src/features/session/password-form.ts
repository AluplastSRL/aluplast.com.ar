import { passwordSchema } from '@repo/schemas';
import { z } from 'zod';

export const PASSWORD_HINT = 'Entre 12 y 128 caracteres. Una frase es más fácil de recordar.';

const newPasswordFields = { newPassword: passwordSchema, confirmation: z.string().min(1) };

const isConfirmed = (value: { readonly newPassword: string; readonly confirmation: string }) =>
    value.newPassword === value.confirmation;
const mismatch = { path: ['confirmation'], message: 'Las contraseñas no coinciden.' };

/** New password typed twice. */
export const newPasswordFormSchema = z.object(newPasswordFields).refine(isConfirmed, mismatch);

/** New password typed twice, plus the current one. */
export const changePasswordFormSchema = z
    .object({ currentPassword: z.string().min(1).max(128), ...newPasswordFields })
    .refine(isConfirmed, mismatch);
