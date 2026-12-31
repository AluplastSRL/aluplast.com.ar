import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react';

interface UnsavedParts {
    readonly parts: ReadonlySet<string>;
    readonly report: (part: string, isDirty: boolean) => void;
}

const UnsavedContext = createContext<UnsavedParts>({ parts: new Set(), report: () => {} });

/** Knows which parts of a page have something written and not saved. */
export function UnsavedPartsProvider({ children }: { readonly children: ReactNode }) {
    const [parts, setParts] = useState<ReadonlySet<string>>(new Set());
    const report = useCallback((part: string, isDirty: boolean) => {
        setParts((current) => {
            if (current.has(part) === isDirty) return current;
            return new Set(
                isDirty ? [...current, part] : [...current].filter((name) => name !== part)
            );
        });
    }, []);
    return <UnsavedContext.Provider value={{ parts, report }}>{children}</UnsavedContext.Provider>;
}

export const useUnsavedParts = () => useContext(UnsavedContext).parts;

/** Tells the page whether one part has something to save, while that part exists. */
export function useReportUnsaved({
    part,
    isDirty
}: {
    readonly part: string;
    readonly isDirty: boolean;
}): void {
    const { report } = useContext(UnsavedContext);
    useEffect(() => {
        report(part, isDirty);
        return () => report(part, false);
    }, [part, isDirty, report]);
}
