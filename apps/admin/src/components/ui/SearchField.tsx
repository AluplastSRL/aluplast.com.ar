import { useEffect, useRef, useState } from 'react';
import { TextField } from './fields.tsx';

const WAIT_MS = 300;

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
    const [text, setText] = useState(value);
    const reported = useRef(value);
    // Another filter can change during the wait: the latest function knows about it.
    const report = useRef(onSearch);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

    // The address can change by itself, for example with the back button.
    useEffect(() => {
        if (value === reported.current) return;
        reported.current = value;
        clearTimeout(timer.current);
        setText(value);
    }, [value]);
    useEffect(() => {
        report.current = onSearch;
    }, [onSearch]);
    useEffect(() => () => clearTimeout(timer.current), []);

    const change = (next: string): void => {
        setText(next);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => {
            reported.current = next.trim();
            report.current(next.trim());
        }, WAIT_MS);
    };
    return (
        <TextField
            label={label}
            type="search"
            maxLength={100}
            value={text}
            onChange={(event) => change(event.target.value)}
        />
    );
}
