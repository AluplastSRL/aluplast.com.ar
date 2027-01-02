import type { PartnerInsert } from '@repo/schemas';

/** What is known of a company: its name, read from its logo, and its site. */
export type PartnerDetails = Required<Pick<PartnerInsert, 'name' | 'websiteUrl'>>;

/**
 * In the order of the logos, which the old site publishes without names. The names were read from
 * each logo. The sites were searched by hand on 2027-01-02, and only the ones whose company,
 * activity and town agree are here. Aluplast has to confirm them: see docs/36.
 */
const COMPANIES: readonly (readonly [name: string | null, websiteUrl?: string])[] = [
    ['Unicenter', 'https://shoppingscencosud.com.ar/unicenter'],
    ['Cencosud', 'https://www.cencosud.com/'],
    ['McDonald’s', 'https://www.mcdonalds.com.ar/'],
    ['Baggio', 'https://www.baggio.com.ar/'],
    ['Río Uruguay Seguros', 'https://www.rus.com.ar/'],
    ['Transporte Mostto', 'https://mostto.ar/'],
    ['Hermann', 'https://www.hermann.com.ar/'],
    ['Copul Emprendimientos Inmobiliarios', 'https://copul.com.ar/'],
    ['Soychú', 'https://www.soychu.com.ar/'],
    ['DM Ropelato', 'https://www.ropelato.com.ar/'],
    ['Aguará Constructora', 'https://www.aguaraconstructora.com/'],
    ['Berardo Agropecuaria', 'https://berardoagropecuaria.com.ar/'],
    ['Urbano Constructora', 'https://urbanoconstructora.com.ar/'],
    ['Noelma', 'https://www.noelma.com.ar/'],
    ['Bonnin Hnos.', 'https://bonninhnos.com.ar/'],
    ['JCB Construcciones', 'https://jcbconstrucciones.com.ar/'],
    ['Baci'],
    ['Entre Ríos Crushing', 'https://www.entrerioscrushing.com.ar/'],
    ['Crafta', 'https://www.crafta.com.ar/'],
    ['Cappelletti Propiedades', 'https://www.cappellettipropiedades.com.ar/'],
    // A badge with the letters CPS, which does not say of whom it is.
    [null],
    ['Sarandí'],
    ['Grupo APC', 'https://grupoapc.com.ar/'],
    ['Agrinsur'],
    ['Alexis Neuwirt Inmuebles', 'https://www.an-inmuebles.com.ar/'],
    ['Codegu', 'https://codegu.com.ar/'],
    ['Hornus'],
    ['Rontaltex'],
    ['Imperial Cord'],
    ['Grupo El Rodeo', 'https://grupoelrodeo.com.ar/'],
    ['Brarda Roda Arquitectura', 'https://brardaroda.com.ar/'],
    ['Inprocil', 'https://inprocil.com/'],
    ['Cardenal Constructora'],
    ['Industrias Pesce', 'https://industriaspesce.com.ar/'],
    ['Agrother'],
    ['Bourlot', 'https://www.bourlot.com.ar/']
];

/** Name and site of the company of a logo, such as `/img/partners/4.png`. */
export function partnerDetails({ logoUrl }: { readonly logoUrl: string }): PartnerDetails {
    const number = Number(/\/(\d+)\.\w+$/.exec(logoUrl)?.[1]);
    const [name = null, websiteUrl = null] = COMPANIES[number - 1] ?? [];
    return { name, websiteUrl };
}
