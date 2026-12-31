const DATE_TIME = new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'short',
    timeStyle: 'short',
    hourCycle: 'h23',
    timeZone: 'America/Argentina/Buenos_Aires'
});

const DAY = new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'short',
    timeZone: 'America/Argentina/Buenos_Aires'
});

/** Date and time of Argentina, for example `31/12/26, 14:30`. */
export function formatDateTime({ value }: { readonly value: string }): string {
    return DATE_TIME.format(new Date(value));
}

/** Day of Argentina, for example `31/12/26`. */
export function formatDay({ value }: { readonly value: string }): string {
    return DAY.format(new Date(value));
}

/** Day of Argentina, as `2026-12-31`. */
export function toDay({ date }: { readonly date: Date }): string {
    return date.toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });
}

/**
 * Instant when a day of Argentina starts, or `undefined` if it is not a day. `addDays`
 * moves it, for example to include the whole last day of a range.
 */
export function startOfDay({
    day,
    addDays = 0
}: {
    readonly day: string | undefined;
    readonly addDays?: number;
}): string | undefined {
    if (day === undefined) return undefined;
    // Argentina has no daylight saving time.
    const date = new Date(`${day}T00:00:00-03:00`);
    if (Number.isNaN(date.getTime())) return undefined;
    date.setUTCDate(date.getUTCDate() + addDays);
    return date.toISOString();
}
