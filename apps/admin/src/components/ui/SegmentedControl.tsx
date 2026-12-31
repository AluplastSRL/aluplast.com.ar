import { useId } from 'react';

/** One choice among a few that are always in sight, such as the site of a list. */
export function SegmentedControl<TValue extends string>({
    label,
    value,
    options,
    onChange
}: {
    readonly label: string;
    readonly value: TValue;
    readonly options: readonly { readonly value: TValue; readonly label: string }[];
    readonly onChange: (value: TValue) => void;
}) {
    const name = useId();
    return (
        <fieldset className="flex max-w-full flex-wrap gap-1 self-start rounded-control border border-line bg-surface p-1 shadow-card">
            <legend className="sr-only">{label}</legend>
            {options.map((option) => (
                <label
                    key={option.value}
                    className="relative flex min-h-control cursor-pointer items-center rounded-control px-3 font-emphasis text-label text-muted transition-colors hover:bg-hover has-checked:bg-primary has-checked:text-on-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
                >
                    <input
                        type="radio"
                        name={name}
                        value={option.value}
                        checked={option.value === value}
                        onChange={() => onChange(option.value)}
                        // Invisible over its text, so it is what the pointer touches.
                        className="absolute inset-0 cursor-pointer opacity-0"
                    />
                    {option.label}
                </label>
            ))}
        </fieldset>
    );
}
