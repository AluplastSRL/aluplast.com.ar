import { ORIGIN } from '../../src/urls.ts';

/** Date used by every fixture page. */
export const FETCHED_AT = '2026-01-01T00:00:00.000Z';

const DESCRIPTION = '<p>Puerta&nbsp;añeja</p><p>de aluminio</p>';

/** Wraps Flight rows the way Next.js embeds them, split across two pushes. */
export const flightPage = (input: { readonly stream: string; readonly canonical?: string }): string => {
    const half = Math.floor(input.stream.length / 2);
    const push = (part: string): string =>
        `<script>self.__next_f.push([1,${JSON.stringify(part)}])</script>`;
    return `<html><head><title>Ficha</title><link rel="canonical" href="${input.canonical ?? ORIGIN}"/></head>
<body>${push(input.stream.slice(0, half))}${push(input.stream.slice(half))}</body></html>`;
};

/** Product page whose description lives in a separate multibyte text row. */
export const productPage = (input: {
    readonly slug: string;
    readonly name?: string;
    readonly state?: string;
    readonly attributes?: readonly unknown[];
    readonly canonical?: string;
}): string => {
    const product = {
        id: 1,
        slug: input.slug,
        name: input.name ?? 'Línea 4000 - Box',
        description: '$20',
        sanitizedDescription: null,
        state: input.state ?? 'Publicado',
        categories: [{ slug: 'mamparas', label: 'mamparas' }],
        images: [{ url: null, s3Url: '/media/a.png', position: 0, storageKey: 'a.png' }],
        documents: [],
        product_features: null
    };
    const attributes = input.attributes ? [input.attributes, 1] : [];
    const text = `20:T${Buffer.byteLength(DESCRIPTION).toString(16)},${DESCRIPTION}`;
    // Row 120 must not be mistaken for row 20.
    const decoy = '120:T3,bad';
    const row = `17:["$","$L21",null,{"product":${JSON.stringify(product)},"attributes":${JSON.stringify(attributes)}}]\n`;
    return flightPage({
        stream: `${decoy}${text}${row}`,
        canonical: input.canonical ?? `${ORIGIN}/catalogo-de-aluminio-y-pvc/${input.slug}.html`
    });
};

/** Attribute groups that reproduce the published technical tables. */
export const TECHNICAL_TABLE = [
    {
        categoryId: '1',
        categoryName: 'Medidas Disponibles',
        attributesByName: [
            { name: 'Ancho Interior', attributes: [{ value: '600mm, 700mm' }] },
            { name: 'Ancho Exterior', attributes: [{ value: '660mm, 760mm' }] }
        ]
    },
    {
        categoryId: '2',
        categoryName: 'Modelos',
        attributesByName: [
            {
                name: '4000-A (2 Paños)',
                attributes: [{ value: 'Ancho: 1000 a 1600 mm  Altura: 1600 / 2000 mm' }]
            },
            { name: 'Ventilación Regulable', attributes: [{ value: 'A pedido' }] }
        ]
    }
] as const;

/** Category page with a visible count and links to the given paths. */
export const categoryPage = (input: {
    readonly count: number;
    readonly links: readonly string[];
}): string =>
    `<html><head><title>Mamparas</title></head><body><main><p>${input.count}<!-- --> producto<!-- -->s</p>
${input.links.map((href) => `<a href="${href}">x</a>`).join('')}</main></body></html>`;
