const formatter = new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'long',
    timeZone: 'America/Argentina/Buenos_Aires'
});

/** Date as a visitor reads it, such as «1 de diciembre de 2026». */
export const formatDate = ({ date }: { readonly date: string }): string =>
    formatter.format(new Date(date));
