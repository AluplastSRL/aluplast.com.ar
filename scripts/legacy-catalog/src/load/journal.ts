/** What a run did. A problem does not stop it, but the command ends with an error. */
export interface Journal {
    readonly created: (what: string) => void;
    readonly note: (text: string) => void;
    readonly problem: (text: string) => void;
    readonly counts: ReadonlyMap<string, number>;
    readonly notes: readonly string[];
    readonly problems: readonly string[];
}

/** Keeps the result of a run and tells each problem as it happens. */
export function createJournal({
    write = () => undefined
}: {
    readonly write?: (line: string) => void;
} = {}): Journal {
    const counts = new Map<string, number>();
    const notes: string[] = [];
    const problems: string[] = [];
    return {
        counts,
        notes,
        problems,
        created: (what) => {
            const count = (counts.get(what) ?? 0) + 1;
            counts.set(what, count);
            if (count % 50 === 0) write(`${what}: ${count}`);
        },
        note: (text) => {
            notes.push(text);
            write(text);
        },
        problem: (text) => {
            problems.push(text);
            write(`Problema: ${text}`);
        }
    };
}
