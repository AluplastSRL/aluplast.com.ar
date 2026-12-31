import { useState } from 'react';
import { type Coordinates, formatCoordinates, parseCoordinates } from '../../lib/coordinates.ts';
import { startOfDay, toDay } from '../../lib/dates.ts';
import { TextField } from './fields.tsx';

interface FieldTexts {
    readonly label: string;
    readonly hint?: string;
    readonly error?: string;
}

/** A year is typed digit by digit, and the first ones are not a date that anybody wants. */
const FIRST_DAY = '1900-01-01';

const readDay = (day: string): string | null => {
    if (day === '') return null;
    return (day >= FIRST_DAY ? startOfDay({ day }) : undefined) ?? 'incomplete';
};

const writeDay = (value: string | null): string => {
    const date = new Date(value ?? '');
    return Number.isNaN(date.getTime()) ? '' : toDay({ date });
};

/** Day of Argentina, given as the instant when it starts. `null` means without date. */
export function DateField({
    value,
    error,
    onChange,
    ...field
}: FieldTexts & {
    readonly value: string | null;
    readonly onChange: (value: string | null) => void;
}) {
    const [day, setDay] = useState(() => writeDay(value));
    // Last value that the text stands for. Another one comes from outside and replaces it.
    const [seen, setSeen] = useState(value);
    if (value !== seen) {
        setSeen(value);
        setDay(writeDay(value));
    }
    const read = ({ value: text, validity }: HTMLInputElement): void => {
        // A date with a part missing has no text either, but it is not an empty one.
        const isPartial = validity.badInput;
        const wasPartial = day === '' && seen === 'incomplete';
        if (text === day && isPartial === wasPartial) return;
        const next = isPartial ? 'incomplete' : readDay(text);
        setDay(text);
        setSeen(next);
        onChange(next);
    };
    return (
        <TextField
            {...field}
            error={error === undefined ? undefined : 'Escriba la fecha completa.'}
            type="date"
            value={day}
            onChange={({ target }) => read(target)}
            // The browser does not tell when only a part of an empty date was written.
            onKeyUp={({ currentTarget }) => read(currentTarget)}
            onBlur={({ currentTarget }) => read(currentTarget)}
        />
    );
}

/** Latitude and longitude in one control, as maps copy them. */
export function CoordinatesField({
    value,
    error,
    onChange,
    ...field
}: FieldTexts & {
    readonly value: Coordinates;
    readonly onChange: (value: Coordinates) => void;
}) {
    const [text, setText] = useState(() => formatCoordinates(value));
    const [seen, setSeen] = useState(value);
    const isSeen =
        Object.is(value.latitude, seen.latitude) && Object.is(value.longitude, seen.longitude);
    if (!isSeen) {
        setSeen(value);
        setText(formatCoordinates(value));
    }
    const isWrong = Number.isNaN(seen.latitude);
    return (
        <TextField
            {...field}
            error={
                isWrong || error !== undefined
                    ? 'Escriba latitud y longitud, por ejemplo -32.4825, -58.2372.'
                    : undefined
            }
            autoComplete="off"
            value={text}
            onChange={({ target }) => {
                const next = parseCoordinates({ text: target.value });
                setText(target.value);
                setSeen(next);
                onChange(next);
            }}
        />
    );
}
