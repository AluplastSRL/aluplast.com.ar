import { describe, expect, it } from 'vitest';
import { missingPasswordRules, passwordSchema, passwordStrength } from '../src/index.ts';

describe('passwordSchema', () => {
    it.each([
        ['length', 'Aa1!aaa'],
        ['lowercase', 'AAAAAA1!'],
        ['uppercase', 'aaaaaa1!'],
        ['number', 'Aaaaaaa!'],
        ['symbol', 'Aaaaaaa1']
    ])('asks for the rule of %s', (rule, password) => {
        expect(missingPasswordRules({ password })).toEqual([rule]);
        expect(passwordSchema.safeParse(password).success).toBe(false);
    });

    it('accepts eight characters with every rule, also with letters of Spanish', () => {
        expect(passwordSchema.safeParse('Aaaaaa1!').success).toBe(true);
        expect(passwordSchema.safeParse('ÑANDÚñá1#').success).toBe(true);
    });

    it('does not take a space nor an accent as a symbol, and has a limit', () => {
        expect(missingPasswordRules({ password: 'Una frasé 1' })).toEqual(['symbol']);
        const long = `Aa1!${'x'.repeat(125)}`;
        expect(passwordSchema.safeParse(long).success).toBe(false);
        expect(missingPasswordRules({ password: long })).toEqual(['length']);
    });
});

describe('passwordStrength', () => {
    it.each([
        ['weak', ''],
        ['weak', 'una frase muy larga sin las reglas'],
        ['fair', 'Mesa#7ko'],
        ['good', 'Mesa#7kotruz'],
        ['strong', 'Mesa#7kotruzplin'],
        ['fair', 'Qwerty#7kotr'],
        ['weak', 'Aaaa#7ko'],
        ['weak', 'P@ssw0rd'],
        ['fair', 'Bienvenido2026!!'],
        ['fair', 'Contraseña20261!']
    ])('is %s for «%s»', (strength, password) => {
        expect(passwordStrength({ password })).toBe(strength);
    });
});
