import { Eye, EyeOff } from 'lucide-react';
import { type ComponentProps, type ReactNode, useId, useState } from 'react';
import { toPickerColor } from '../../lib/color.ts';
import { IconButton } from './Button.tsx';

const CONTROL =
    'w-full min-h-control rounded-control border bg-surface px-3 py-2 text-body transition-colors placeholder:text-muted disabled:bg-canvas sm:text-label';

interface FieldOptions {
    readonly label: string;
    readonly hint?: string;
    readonly error?: string;
}

/** Label, hint and error of a control, connected for screen readers. */
function Field({
    label,
    hint,
    error,
    children
}: FieldOptions & {
    readonly children: (control: {
        readonly id: string;
        readonly 'aria-invalid': boolean;
        readonly 'aria-describedby': string | undefined;
        readonly className: string;
    }) => ReactNode;
}) {
    const id = useId();
    const description = error ?? hint;
    return (
        <div className="flex flex-col gap-1.5">
            <label htmlFor={id} className="font-emphasis text-label">
                {label}
            </label>
            {children({
                id,
                'aria-invalid': error !== undefined,
                'aria-describedby': description === undefined ? undefined : `${id}-text`,
                className: `${CONTROL} ${error === undefined ? 'border-field' : 'border-danger'}`
            })}
            {description !== undefined && (
                <p
                    id={`${id}-text`}
                    className={`text-label ${error === undefined ? 'text-muted' : 'text-danger'}`}
                >
                    {description}
                </p>
            )}
        </div>
    );
}

/** One-line text control. */
export function TextField({
    label,
    hint,
    error,
    ...props
}: FieldOptions & ComponentProps<'input'>) {
    return (
        <Field label={label} hint={hint} error={error}>
            {(control) => <input type="text" {...props} {...control} />}
        </Field>
    );
}

/** Password that can be shown while it is written. It starts hidden. */
export function PasswordField({
    label,
    hint,
    error,
    describedBy,
    ...props
}: FieldOptions &
    Omit<ComponentProps<'input'>, 'type'> & {
        /** Identifier of a longer explanation, next to the field. */
        readonly describedBy?: string;
    }) {
    const [isVisible, setIsVisible] = useState(false);
    return (
        <Field label={label} hint={hint} error={error}>
            {({ className, ...control }) => (
                <div className="relative">
                    <input
                        {...props}
                        {...control}
                        aria-describedby={
                            [control['aria-describedby'], describedBy].filter(Boolean).join(' ') ||
                            undefined
                        }
                        type={isVisible ? 'text' : 'password'}
                        autoCapitalize="none"
                        spellCheck={false}
                        className={`${className} pr-12`}
                    />
                    <span className="absolute inset-y-0 right-0">
                        <IconButton
                            label={`${isVisible ? 'Ocultar' : 'Mostrar'}: ${label}`}
                            icon={isVisible ? EyeOff : Eye}
                            onClick={() => setIsVisible(!isVisible)}
                        />
                    </span>
                </div>
            )}
        </Field>
    );
}

/** Text control with several lines. */
export function TextAreaField({
    label,
    hint,
    error,
    ...props
}: FieldOptions & ComponentProps<'textarea'>) {
    return (
        <Field label={label} hint={hint} error={error}>
            {(control) => <textarea rows={4} {...props} {...control} />}
        </Field>
    );
}

/** Native selector: it works the same with keyboard, mouse and phone. */
export function SelectField({
    label,
    hint,
    error,
    children,
    ...props
}: FieldOptions & ComponentProps<'select'>) {
    return (
        <Field label={label} hint={hint} error={error}>
            {(control) => (
                <select {...props} {...control}>
                    {children}
                </select>
            )}
        </Field>
    );
}

/** Yes or no. The text explains what happens when it is marked. */
export function CheckboxField({
    label,
    hint,
    ...props
}: Omit<FieldOptions, 'error'> & Omit<ComponentProps<'input'>, 'className' | 'type'>) {
    const id = useId();
    return (
        <div className="flex items-start gap-3">
            <input
                {...props}
                type="checkbox"
                id={id}
                aria-describedby={hint === undefined ? undefined : `${id}-text`}
                className="mt-1 size-4 shrink-0 accent-primary"
            />
            <div>
                <label htmlFor={id} className="font-emphasis text-label">
                    {label}
                </label>
                {hint !== undefined && (
                    <p id={`${id}-text`} className="text-label text-muted">
                        {hint}
                    </p>
                )}
            </div>
        </div>
    );
}

/** Color as `#rrggbb`, typed or chosen. `null` means that it is unknown. */
export function ColorField({
    label,
    hint,
    error,
    value,
    onChange
}: FieldOptions & {
    readonly value: string | null;
    readonly onChange: (value: string | null) => void;
}) {
    return (
        <Field label={label} hint={hint} error={error}>
            {(control) => (
                <div className="flex items-center gap-2">
                    <input
                        {...control}
                        type="text"
                        placeholder="Sin definir"
                        maxLength={7}
                        value={value ?? ''}
                        onChange={({ target }) =>
                            onChange(target.value.trim() === '' ? null : target.value.trim())
                        }
                    />
                    <input
                        type="color"
                        aria-label={`Elegir: ${label}`}
                        value={toPickerColor({ color: value })}
                        onChange={({ target }) => onChange(target.value)}
                        className="h-control w-14 shrink-0 rounded-control border border-field bg-surface p-1"
                    />
                </div>
            )}
        </Field>
    );
}

/** Label, hint and error of something made of several controls. */
export function FieldGroup({
    label,
    hint,
    error,
    children
}: FieldOptions & { readonly children: ReactNode }) {
    const id = useId();
    const description = error ?? hint;
    return (
        // biome-ignore lint/a11y/useSemanticElements: a fieldset would also disable its content
        <div
            role="group"
            aria-labelledby={id}
            aria-describedby={description === undefined ? undefined : `${id}-text`}
            className="flex flex-col gap-1.5"
        >
            <p id={id} className="font-emphasis text-label">
                {label}
            </p>
            {children}
            {description !== undefined && (
                <p
                    id={`${id}-text`}
                    className={`text-label ${error === undefined ? 'text-muted' : 'text-danger'}`}
                >
                    {description}
                </p>
            )}
        </div>
    );
}
