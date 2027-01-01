import type {
    LineTier,
    MediaPublic,
    ProductPublicResponse,
    VariantAvailability
} from '@repo/schemas';

export const TIER_NAMES: Readonly<Record<LineTier, string>> = {
    low: 'Prestación baja',
    medium: 'Prestación media',
    high: 'Prestación alta'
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

/**
 * Whether the notes of a model already say every one of its measures: each name and each value,
 * as many times as it is used. With any doubt the page shows both.
 */
export function notesCoverMeasures({
    notes,
    measures
}: Pick<ProductPublicResponse['models'][number], 'notes' | 'measures'>): boolean {
    if (notes === null) return false;
    const text = notes.toLowerCase();
    const plain = notes.replace(/(\d)\.(?=\d{3}\b)/g, '$1').replace(/(\d),(?=\d)/g, '$1.');
    const written: string[] = plain.match(/\d+(?:\.\d+)?/g) ?? [];
    return measures.every((measure) => {
        if (!text.includes(measure.label.toLowerCase())) return false;
        if (measure.kind === 'text') return text.includes(measure.text.toLowerCase());
        const values = measure.kind === 'range' ? [measure.min, measure.max] : measure.values;
        return values.every((value) => {
            const position = written.indexOf(String(value));
            if (position !== -1) written.splice(position, 1);
            return position !== -1;
        });
    });
}
