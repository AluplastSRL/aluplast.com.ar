const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 } as const;
const SENSITIVE_KEY =
    /password|secret|token|authorization|cookie|email|phone|receipt|database_?url/i;

export type LogLevel = keyof typeof LEVELS;

export interface LogInput {
    readonly message: string;
    readonly context?: Readonly<Record<string, unknown>>;
}

export type Logger = Readonly<Record<LogLevel, (input: LogInput) => void>>;

/** Replaces the values of sensitive keys, recursively, before they are written. */
function redact(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(redact);
    if (typeof value !== 'object' || value === null) return value;
    return Object.fromEntries(
        Object.entries(value).map(([key, entry]) => [
            key,
            SENSITIVE_KEY.test(key) ? '[redacted]' : redact(entry)
        ])
    );
}

/** Creates a JSON line logger with a minimum level and key-based redaction. */
export function createLogger({
    level,
    write = (line) => console.info(line)
}: {
    readonly level: LogLevel;
    readonly write?: (line: string) => void;
}): Logger {
    const emit =
        (entryLevel: LogLevel) =>
        ({ message, context }: LogInput): void => {
            if (LEVELS[entryLevel] < LEVELS[level]) return;
            write(JSON.stringify({ level: entryLevel, message, context: redact(context) }));
        };
    return { debug: emit('debug'), info: emit('info'), warn: emit('warn'), error: emit('error') };
}
