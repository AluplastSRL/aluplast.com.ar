/** Attribute that the old site does not have: it is read from the names of its products. */
export const OPENING = { key: 'apertura', name: 'Apertura' } as const;

const OPENINGS = [
    'Banderola',
    'Corrediza',
    'Desplazable',
    'Oscilobatiente',
    'Paño Fijo',
    'Pivotante',
    'Plegadiza',
    'Proyectante',
    'Rebatir',
    'Vaivén'
] as const;
const CATEGORIES = ['aberturas', 'puertas', 'ventanas'];

/** Whether a product is a door or a window of the openings of the company. */
export const isOpening = ({ categories }: { readonly categories: readonly string[] }): boolean =>
    categories.some((slug) => CATEGORIES.includes(slug));

/**
 * Way of opening that the name of a door or window says, or `null`. It only fills the filters of a
 * test load: the client has to confirm it (see `docs/36-textos-para-validar.md`).
 */
export function readOpening({
    title,
    categories
}: {
    readonly title: string;
    readonly categories: readonly string[];
}): string | null {
    if (!isOpening({ categories })) return null;
    return OPENINGS.find((name) => title.includes(name)) ?? null;
}
