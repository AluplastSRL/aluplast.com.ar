import { useState } from 'react';
import { formatNumber, formatNumberList, parseNumber, parseNumberList } from '../../lib/number.ts';
import { TextField } from './fields.tsx';

interface NumericOptions {
    readonly label: string;
    readonly hint?: string;
    readonly error?: string;
}

/**
 * Number written as people do. What is not a number is given as `NaN`, so it is never saved
 * as another value. When leaving, it shows how it was understood.
 */
export function NumberField({
    value,
    decimals,
    hasThousands = false,
    error,
    onChange,
    ...field
}: NumericOptions & {
    readonly value: number | null;
    readonly decimals?: number;
    readonly hasThousands?: boolean;
    readonly onChange: (value: number | null) => void;
}) {
    const [text, setText] = useState(() => formatNumber({ value, hasThousands }));
    // Last value that the text stands for. Another one comes from outside and replaces it.
    const [seen, setSeen] = useState(value);
    if (!Object.is(value, seen)) {
        setSeen(value);
        setText(formatNumber({ value, hasThousands }));
    }
    const isWrong = text.trim() !== '' && Number.isNaN(seen);
    const help =
        decimals === undefined
            ? 'Escriba un número, por ejemplo 70,5.'
            : `Escriba un número, con hasta ${decimals} decimales.`;
    return (
        <TextField
            {...field}
            error={isWrong ? help : error}
            inputMode="decimal"
            autoComplete="off"
            value={text}
            onChange={({ target }) => {
                const next = parseNumber({ text: target.value, decimals });
                setText(target.value);
                setSeen(next);
                onChange(next);
            }}
            onBlur={() => {
                if (!isWrong) setText(formatNumber({ value: seen, hasThousands }));
            }}
        />
    );
}

/** Several numbers in one control, such as the widths in which something is made. */
export function NumberListField({
    values,
    error,
    onChange,
    ...field
}: NumericOptions & {
    readonly values: readonly number[];
    readonly onChange: (values: number[]) => void;
}) {
    const [text, setText] = useState(() => formatNumberList({ values }));
    const [seen, setSeen] = useState(values.join());
    if (values.join() !== seen) {
        setSeen(values.join());
        setText(formatNumberList({ values }));
    }
    const isWrong = values.some(Number.isNaN);
    return (
        <TextField
            {...field}
            error={isWrong ? 'Escriba solo números, separados con punto y coma.' : error}
            autoComplete="off"
            value={text}
            onChange={({ target }) => {
                const next = parseNumberList({ text: target.value });
                setText(target.value);
                setSeen(next.join());
                onChange(next);
            }}
            onBlur={() => {
                if (!isWrong) setText(formatNumberList({ values }));
            }}
        />
    );
}
