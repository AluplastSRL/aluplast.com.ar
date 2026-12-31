import { PASSWORD_MAX_LENGTH, passwordSchema } from '@repo/schemas';
import { z } from 'zod';

const newPasswordFields = { newPassword: passwordSchema, confirmation: z.string().min(1) };

const isConfirmed = (value: { readonly newPassword: string; readonly confirmation: string }) =>
    value.newPassword === value.confirmation;
const mismatch = { path: ['confirmation'], message: 'Must be the same password' };

/** New password typed twice. */
export const newPasswordFormSchema = z.object(newPasswordFields).refine(isConfirmed, mismatch);

/** New password typed twice, plus the current one. */
export const changePasswordFormSchema = z
    .object({ currentPassword: z.string().min(1).max(PASSWORD_MAX_LENGTH), ...newPasswordFields })
    .refine(isConfirmed, mismatch);
