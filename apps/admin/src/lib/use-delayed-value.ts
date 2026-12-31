import { useEffect, useRef, useState } from 'react';

const WAIT_MS = 300;

/**
 * Value of a control that reports it when the person stops typing. The control keeps what
 * was typed meanwhile, because the address answers later than the keyboard.
 */
export function useDelayedValue({
    value,
    onReport
}: {
    readonly value: string;
    readonly onReport: (value: string) => void;
}): { readonly typed: string; readonly change: (next: string) => void } {
    const [typed, setTyped] = useState(value);
    const reported = useRef(value);
    // Another filter can change during the wait: the latest function knows about it.
    const report = useRef(onReport);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

    // The address can change by itself, for example with the back button.
    useEffect(() => {
        if (value === reported.current) return;
        reported.current = value;
        clearTimeout(timer.current);
        setTyped(value);
    }, [value]);
    useEffect(() => {
        report.current = onReport;
    }, [onReport]);
    useEffect(() => () => clearTimeout(timer.current), []);

    const change = (next: string): void => {
        setTyped(next);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => {
            reported.current = next.trim();
            report.current(next.trim());
        }, WAIT_MS);
    };
    return { typed, change };
}
