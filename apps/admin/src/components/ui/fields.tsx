import { type ComponentProps, type ReactNode, useId } from 'react';

const CONTROL =
    'w-full min-h-control rounded-control border bg-surface px-3 py-2 text-body sm:text-label disabled:bg-canvas';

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
