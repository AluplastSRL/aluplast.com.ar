import type {
    LineTier,
    MediaPublic,
    ProductPublicResponse,
    VariantAvailability
} from '@repo/schemas';

/** Performance of a line. */
export const TIER_NAMES: Readonly<Record<LineTier, string>> = {
    low: 'Baja',
    medium: 'Media',
    high: 'Alta'
};

export const AVAILABILITY_NAMES: Readonly<Record<VariantAvailability, string>> = {
    available: 'Disponible',
    consult_only: 'A consultar',
    unavailable: 'No disponible'
};

const FINISH_TITLES = { structure: 'Color', fabric: 'Tela' } as const;

type OfferedFinish = ProductPublicResponse['finishes'][number]['finish'];

export interface FinishOption {
    readonly finish: OfferedFinish;
    /** Lines that offer it, or `null` if every line does. */
    readonly lineIds: readonly string[] | null;
}

export interface FinishGroup {
    readonly kind: OfferedFinish['kind'];
    readonly title: string;
    readonly series: readonly {
        readonly name: string | null;
        readonly options: readonly FinishOption[];
    }[];
}

/** Colors and fabrics to choose, each one once, grouped by its commercial series. */
export function groupFinishes({
    finishes
}: Pick<ProductPublicResponse, 'finishes'>): FinishGroup[] {
    const options = new Map<string, FinishOption>();
    for (const { finish, lineId } of finishes) {
        const known = options.get(finish.id);
        const isInEveryLine = lineId === null || known?.lineIds === null;
        const lineIds = isInEveryLine ? null : [...(known?.lineIds ?? []), lineId];
        options.set(finish.id, { finish, lineIds });
    }
    return (['structure', 'fabric'] as const).flatMap((kind) => {
        const series = new Map<string | null, FinishOption[]>();
        for (const option of options.values()) {
            if (option.finish.kind !== kind) continue;
            const name = option.finish.series;
            series.set(name, [...(series.get(name) ?? []), option]);
        }
        const groups = [...series].map(([name, group]) => ({ name, options: group }));
        return groups.length > 0 ? [{ kind, title: FINISH_TITLES[kind], series: groups }] : [];
    });
}

/** File of a product, with the lines that it belongs to or `null` if it is for all of them. */
export interface ProductFile {
    readonly media: MediaPublic;
    readonly lineIds: readonly string[] | null;
}

export interface ProductFiles {
    readonly pictures: readonly ProductFile[];
    readonly videos: readonly MediaPublic[];
    readonly documents: readonly { readonly media: MediaPublic; readonly name: string }[];
}

/** Sorts the files of a product by how the page shows them, each one once. */
export function sortFiles({
    media,
    lines
}: Pick<ProductPublicResponse, 'media' | 'lines'>): ProductFiles {
    const files = new Map<string, ProductFile & { readonly name: string }>();
    for (const { media: file, role, lineId } of media) {
        const known = files.get(file.id);
        const isForAll = lineId === null || known?.lineIds === null;
        const fallback = role === 'instructions' ? 'Instructivo' : 'Ficha técnica';
        files.set(file.id, {
            media: file,
            lineIds: isForAll ? null : [...(known?.lineIds ?? []), lineId],
            name: known?.name ?? file.altText ?? fallback
        });
    }
    const ofKind = (kind: MediaPublic['kind']) =>
        [...files.values()].filter((file) => file.media.kind === kind);
    const documents = ofKind('document').map(({ media: file, lineIds, name }) => {
        const owners = lines.filter(({ id }) => lineIds?.includes(id)).map((line) => line.name);
        return { media: file, name: [name, ...owners].join(', ') };
    });
    return {
        pictures: ofKind('image').map(({ media: file, lineIds }) => ({ media: file, lineIds })),
        videos: ofKind('video').map(({ media: file }) => file),
        documents: documents.map(({ media: file, name }, index) => {
            const isRepeated = documents.filter((other) => other.name === name).length > 1;
            const order = documents.slice(0, index + 1).filter((other) => other.name === name);
            return { media: file, name: isRepeated ? `${name} ${order.length}` : name };
        })
    };
}

/** Sample of a color, to see it among the photos once it is chosen. */
export interface ColorPicture {
    readonly finishId: string;
    readonly media: MediaPublic;
    readonly caption: string;
}

/** Samples of the colors and fabrics that can be chosen. A single one has nothing to compare. */
export function colorPictures({
    finishes
}: Pick<ProductPublicResponse, 'finishes'>): ColorPicture[] {
    return groupFinishes({ finishes })
        .map(({ series }) => series.flatMap(({ options }) => options))
        .filter((options) => options.length > 1)
        .flat()
        .flatMap(({ finish: { id, kind, name, swatch } }) =>
            swatch?.kind === 'image'
                ? [
                      {
                          finishId: id,
                          media: swatch,
                          caption: kind === 'structure' ? `Color ${name.toLowerCase()}` : name
                      }
                  ]
                : []
        );
}

/** Name of a combination: its own one or the names of what it is made of. */
export function nameVariant({
    variant,
    product
}: {
    readonly variant: ProductPublicResponse['variants'][number];
    readonly product: Pick<ProductPublicResponse, 'finishes' | 'lines'>;
}): string {
    if (variant.name !== null) return variant.name;
    const line = product.lines.find(({ id }) => id === variant.lineId)?.name;
    const finishes = variant.finishes.map(
        ({ id }) => product.finishes.find(({ finish }) => finish.id === id)?.finish.name
    );
    const parts = [line, ...finishes].filter((part) => part !== undefined);
    return parts.length > 0 ? parts.join(', ') : 'Combinación única';
}

/** Text of an attribute, with its unit. */
export function formatAttribute({
    attribute
}: {
    readonly attribute: ProductPublicResponse['attributes'][number];
}): string {
    return attribute.values
        .map((value) => {
            if (typeof value === 'boolean') return value ? 'Sí' : 'No';
            const text = typeof value === 'number' ? value.toLocaleString('es-AR') : value;
            return attribute.unit === null ? text : `${text} ${attribute.unit}`;
        })
        .join(', ');
}
