import { z } from 'zod';

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export const PASSWORD_RULES = ['length', 'lowercase', 'uppercase', 'number', 'symbol'] as const;
export type PasswordRule = (typeof PASSWORD_RULES)[number];

const PATTERNS: Readonly<Record<Exclude<PasswordRule, 'length'>, RegExp>> = {
    lowercase: /\p{Ll}/u,
    uppercase: /\p{Lu}/u,
    number: /\d/,
    symbol: /[^\p{L}\p{M}\p{N}\s]/u
};

/** Rules that a password does not meet yet. */
export const missingPasswordRules = ({ password }: { readonly password: string }): PasswordRule[] =>
    PASSWORD_RULES.filter((rule) =>
        rule === 'length'
            ? password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH
            : !PATTERNS[rule].test(password)
    );

/** Password rules, shared by the panel forms and the API. */
export const passwordSchema = z
    .string()
    .min(PASSWORD_MIN_LENGTH)
    .max(PASSWORD_MAX_LENGTH)
    .refine(
        (password) => missingPasswordRules({ password }).every((rule) => rule === 'length'),
        'Must have lowercase, uppercase, a number and a symbol'
    );

/** From the easiest to the hardest to guess. */
export const PASSWORD_STRENGTHS = ['weak', 'fair', 'good', 'strong'] as const;
export type PasswordStrength = (typeof PASSWORD_STRENGTHS)[number];

/** What anybody tries first: common words, keyboard rows, years and repeated characters. */
const EASY =
    /p[a@]ss?w[o0]rd|contrase|clave|bienvenid|verano|invierno|qwerty|asdf|abc|123|987|admin|aluplast|(?:19|20)\d\d|(.)\1\1/i;

/**
 * Orientation for whoever chooses a password: it never prevents saving. Length counts the
 * most. One that breaks a rule is weak, and one with something easy to guess is fair at most.
 */
export function passwordStrength({ password }: { readonly password: string }): PasswordStrength {
    if (!passwordSchema.safeParse(password).success) return 'weak';
    if (EASY.test(password)) return password.length >= 12 ? 'fair' : 'weak';
    if (password.length >= 16) return 'strong';
    return password.length >= 12 ? 'good' : 'fair';
}
