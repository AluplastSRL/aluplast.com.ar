import { useDelayedValue } from '../../lib/use-delayed-value.ts';
import { TextField } from './fields.tsx';

/** Search box that reports the text when the person stops typing. */
export function SearchField({
    label,
    value,
    onSearch
}: {
    readonly label: string;
    readonly value: string;
    readonly onSearch: (text: string) => void;
}) {
    const { typed, change } = useDelayedValue({ value, onReport: onSearch });
    return (
        <TextField
            label={label}
            type="search"
            maxLength={100}
            value={typed}
            onChange={(event) => change(event.target.value)}
        />
    );
}

/** Date filter, as `2026-12-31`, or empty. The year can be typed digit by digit. */
export function DateFilter({
    label,
    value,
    min,
    max,
    onPick
}: {
    readonly label: string;
    readonly value: string;
    readonly min?: string;
    readonly max?: string;
    readonly onPick: (day: string) => void;
}) {
    const { typed, change } = useDelayedValue({ value, onReport: onPick });
    return (
        <TextField
            label={label}
            type="date"
            min={min}
            max={max}
            value={typed}
            onChange={(event) => change(event.target.value)}
        />
    );
}
