import { z } from 'zod';

const PUSH = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;

/** Reassembles the React Flight stream embedded in a Next.js page. */
export const extractFlightStream = ({ html }: { readonly html: string }): string => {
    let stream = '';
    for (const match of html.matchAll(PUSH)) {
        stream += z.string().parse(JSON.parse(match[1] ?? '""'));
    }
    return stream;
};

/** Returns the end index of the JSON value that starts at `start`. */
const findJsonEnd = (text: string, start: number): number => {
    let depth = 0;
    let inString = false;
    for (let i = start; i < text.length; i += 1) {
        const char = text[i];
        if (inString) {
            if (char === '\\') {
                i += 1;
            } else if (char === '"') {
                inString = false;
            }
        } else if (char === '"') {
            inString = true;
        } else if (char === '{' || char === '[') {
            depth += 1;
        } else if (char === '}' || char === ']') {
            depth -= 1;
            if (depth === 0) {
                return i + 1;
            }
        }
    }
    throw new Error('Unterminated JSON value in page payload');
};

/** Parses the object or array that follows `marker`, or null when it is absent. */
export const readJsonAfter = (input: {
    readonly stream: string;
    readonly marker: string;
}): unknown => {
    const at = input.stream.indexOf(input.marker);
    if (at < 0) {
        return null;
    }
    const start = at + input.marker.length;
    return JSON.parse(input.stream.slice(start, findJsonEnd(input.stream, start)));
};

/**
 * Reads the text rows (`id:T<hex byte length>,<text>`) of a Flight stream. Rows
 * are walked in order because a text row has no trailing newline, and its length
 * counts UTF-8 bytes, not characters.
 */
export const readTextRows = ({
    stream
}: {
    readonly stream: string;
}): ReadonlyMap<string, string> => {
    const bytes = Buffer.from(stream, 'utf8');
    const rows = new Map<string, string>();
    let at = 0;
    while (at < bytes.length) {
        const colon = bytes.indexOf(':', at);
        if (colon < 0) {
            break;
        }
        const comma = bytes[colon + 1] === 0x54 ? bytes.indexOf(',', colon) : -1;
        if (comma > 0) {
            const id = bytes.toString('utf8', at, colon).trim();
            const end = comma + 1 + Number.parseInt(bytes.toString('utf8', colon + 2, comma), 16);
            rows.set(id, bytes.toString('utf8', comma + 1, end));
            at = end;
        } else {
            const newline = bytes.indexOf('\n', colon);
            at = newline < 0 ? bytes.length : newline + 1;
        }
    }
    return rows;
};

/** Resolves a `$id` reference, or returns null when its row is missing. */
export const resolveTextRef = (input: {
    readonly rows: ReadonlyMap<string, string>;
    readonly value: string | null;
}): string | null => {
    const id = input.value === null ? undefined : /^\$([0-9a-f]+)$/.exec(input.value)?.[1];
    return id === undefined ? input.value : (input.rows.get(id) ?? null);
};
