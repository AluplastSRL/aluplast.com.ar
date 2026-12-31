const DATE_TIME = new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'short',
    timeStyle: 'short',
    hourCycle: 'h23',
    timeZone: 'America/Argentina/Buenos_Aires'
});

/** Date and time of Argentina, for example `31/12/26, 14:30`. */
export function formatDateTime({ value }: { readonly value: string }): string {
    return DATE_TIME.format(new Date(value));
}
