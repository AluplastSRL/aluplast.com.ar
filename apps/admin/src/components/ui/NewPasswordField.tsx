import {
    missingPasswordRules,
    PASSWORD_MAX_LENGTH,
    PASSWORD_MIN_LENGTH,
    PASSWORD_RULES,
    PASSWORD_STRENGTHS,
    type PasswordRule,
    type PasswordStrength,
    passwordStrength
} from '@repo/schemas';
import { Check, Circle } from 'lucide-react';
import { type ComponentProps, useId } from 'react';
import { PasswordField } from './fields.tsx';

const RULES: Readonly<Record<PasswordRule, string>> = {
    length: `Entre ${PASSWORD_MIN_LENGTH} y ${PASSWORD_MAX_LENGTH} caracteres`,
    lowercase: 'Una letra minúscula',
    uppercase: 'Una letra mayúscula',
    number: 'Un número',
    symbol: 'Un carácter especial, por ejemplo ! # % o -'
};

const STRENGTHS: Readonly<
    Record<
        PasswordStrength,
        { readonly label: string; readonly bar: string; readonly text: string }
    >
> = {
    weak: { label: 'Débil', bar: 'bg-danger', text: 'text-danger' },
    fair: { label: 'Aceptable', bar: 'bg-warning', text: 'text-warning' },
    good: { label: 'Buena', bar: 'bg-primary', text: 'text-primary' },
    strong: { label: 'Muy buena', bar: 'bg-success', text: 'text-success' }
};

/** Password that somebody chooses, with its rules and how hard it is to guess. */
export function NewPasswordField({
    value,
    ...props
}: Omit<ComponentProps<typeof PasswordField>, 'value' | 'hint' | 'describedBy'> & {
    /** What is written so far. */
    readonly value: string;
}) {
    const id = useId();
    const missing = missingPasswordRules({ password: value });
    const strength = passwordStrength({ password: value });
    const level = value === '' ? 0 : PASSWORD_STRENGTHS.indexOf(strength) + 1;
    const { label, bar, text } = STRENGTHS[strength];
    const pending =
        missing.length === 0 ? 'Cumple todas las reglas.' : `Reglas que faltan: ${missing.length}.`;
    return (
        <div className="flex flex-col gap-3">
            <PasswordField autoComplete="new-password" {...props} describedBy={id} />
            <div className="flex flex-col gap-1.5">
                <p className="flex justify-between text-label text-muted">
                    <span id={`${id}-level`}>Nivel de seguridad</span>
                    {level > 0 && (
                        <span aria-hidden="true" className={`font-emphasis ${text}`}>
                            {label}
                        </span>
                    )}
                </p>
                <p role="status" className="sr-only">
                    {level > 0 && `Nivel: ${label}. ${pending}`}
                </p>
                <meter
                    aria-labelledby={`${id}-level`}
                    aria-valuetext={level === 0 ? 'Sin escribir' : label}
                    max={PASSWORD_STRENGTHS.length}
                    value={level}
                    className="sr-only"
                />
                <div aria-hidden="true" className="flex gap-1">
                    {PASSWORD_STRENGTHS.map((step, index) => (
                        <span
                            key={step}
                            className={`h-1.5 flex-1 rounded-pill transition-colors ${index < level ? bar : 'bg-line'}`}
                        />
                    ))}
                </div>
            </div>
            <ul id={id} aria-label="Reglas de la contraseña" className="flex flex-col gap-1">
                {PASSWORD_RULES.map((rule) => {
                    const isMet = !missing.includes(rule);
                    const Icon = isMet ? Check : Circle;
                    return (
                        <li
                            key={rule}
                            className={`flex items-center gap-2 text-label ${isMet ? 'text-success' : 'text-muted'}`}
                        >
                            <Icon aria-hidden="true" className="size-4 shrink-0" />
                            <span>
                                {RULES[rule]}
                                <span className="sr-only">{isMet ? ' (cumple)' : ' (falta)'}</span>
                            </span>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
