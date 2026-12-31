/**
 * Whether two values of JSON are the same. The order of the keys does not matter: the
 * database gives them back in its own order.
 */
export function isSame(first: unknown, second: unknown): boolean {
    if (Object.is(first, second)) return true;
    if (!isObject(first) || !isObject(second)) return false;
    if (Array.isArray(first) !== Array.isArray(second)) return false;
    const names = new Set([...Object.keys(first), ...Object.keys(second)]);
    return [...names].every((name) => isSame(first[name], second[name]));
}

const isObject = (value: unknown): value is Readonly<Record<string, unknown>> =>
    typeof value === 'object' && value !== null;
