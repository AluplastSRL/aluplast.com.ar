import {
    type AuditAction,
    type AuditEntity,
    type AuditEventResponse,
    ORDER_STATUS_LABELS,
    SITE_LABELS,
    siteContentKeySchema
} from '@repo/schemas';
import { formatDateTime } from '../../lib/dates.ts';
import { isSame } from '../../lib/is-same.ts';
import {
    ATTRIBUTE_TYPE_LABELS,
    BRANCH_KIND_LABELS,
    EMAIL_KIND_LABELS,
    LINE_TIER_LABELS,
    NEWS_KIND_LABELS,
    PUBLICATION_STATUS_LABELS,
    REDIRECT_ORIGIN_LABELS,
    REVIEW_SOURCE_LABELS,
    ROLE_LABELS,
    SOCIAL_NETWORK_LABELS
} from '../../lib/labels.ts';
import { BLOCK_INFO } from '../sites/block-info.ts';

export const AUDIT_ENTITY_LABELS: Readonly<Record<AuditEntity, string>> = {
    product: 'Producto',
    product_publication: 'Producto en un sitio',
    category: 'Categoría',
    line: 'Línea',
    finish: 'Color o tela',
    attribute: 'Atributo',
    media: 'Archivo',
    project: 'Obra',
    news_item: 'Novedad',
    service: 'Servicio',
    branch: 'Sucursal',
    partner: 'Empresa',
    faq: 'Pregunta frecuente',
    review: 'Reseña',
    site_content: 'Texto de un sitio',
    redirect: 'Redirección',
    order: 'Pedido',
    inquiry: 'Consulta',
    user: 'Usuario',
    email: 'Correo'
};

export const AUDIT_ACTION_LABELS: Readonly<Record<AuditAction, string>> = {
    create: 'Creación',
    update: 'Cambio',
    publish: 'Publicación',
    archive: 'Archivado',
    delete: 'Eliminación',
    restore: 'Restauración',
    purge: 'Borrado definitivo',
    reorder: 'Cambio de orden',
    take: 'Pedido tomado',
    assign: 'Asignación',
    close: 'Cierre',
    reopen: 'Reapertura',
    export: 'Exportación',
    invite: 'Invitación',
    enable: 'Activación',
    disable: 'Desactivación',
    retry: 'Reintento de envío'
};

/** What the event is about, for example `Producto: Silla`. */
export function describeSubject({
    entity,
    subject,
    entityId
}: Pick<AuditEventResponse, 'entity' | 'subject' | 'entityId'>): string {
    const label = AUDIT_ENTITY_LABELS[entity];
    // The order of a list and an export are about several of them.
    if (entityId === null) return `${label}: varios`;
    if (subject === null) return `${label}: ya no existe`;
    const name = nameOf({ entity, name: subject.name });
    const site = subject.site === null ? '' : ` (${SITE_LABELS[subject.site]})`;
    return `${label}${name === null ? '' : `: ${name}`}${site}`;
}

function nameOf({
    entity,
    name
}: {
    readonly entity: AuditEntity;
    readonly name: string | null;
}): string | null {
    if (entity === 'partner') return name ?? 'sin nombre';
    if (entity === 'site_content') {
        const key = siteContentKeySchema.safeParse(name).data;
        return key === undefined ? name : BLOCK_INFO[key].title;
    }
    if (entity === 'email') return translate({ labels: EMAIL_KIND_LABELS, value: name });
    return name;
}

/** Fields that the history can name. One that is missing is shown as the API calls it. */
const FIELD_LABELS: Readonly<Record<string, string>> = {
    address: 'Domicilio',
    altText: 'Descripción',
    answer: 'Respuesta',
    attributeIds: 'Filtros',
    attributes: 'Filtros',
    authorName: 'Autor',
    body: 'Contenido',
    branchId: 'Sucursal',
    category: 'Tema',
    categoryIds: 'Categorías',
    code: 'Código',
    colorHex: 'Color',
    confirmation: 'Texto de confirmación',
    coverMediaId: 'Portada',
    deletedAt: 'Papelera',
    description: 'Descripción',
    details: 'Detalles',
    email: 'Correo',
    externalUrl: 'Enlace a la publicación',
    features: 'Beneficios',
    figures: 'Cifras',
    finishes: 'Colores',
    format: 'Formato',
    fromPath: 'Dirección anterior',
    ids: 'Orden',
    imageMediaId: 'Imagen',
    introduction: 'Texto antes del formulario',
    isFeatured: 'Destacado',
    isFilterable: 'Se usa como filtro',
    key: 'Clave',
    kind: 'Tipo',
    latitude: 'Latitud',
    legacyUrl: 'Dirección en el sitio anterior',
    lines: 'Líneas',
    link: 'Botón',
    locality: 'Localidad',
    location: 'Lugar',
    logoMediaId: 'Logo',
    longitude: 'Longitud',
    mapsUrl: 'Enlace a Google Maps',
    media: 'Fotos, videos y documentos',
    mediaIds: 'Fotos y videos',
    models: 'Modelos',
    name: 'Nombre',
    note: 'Nota',
    openingHours: 'Horarios',
    options: 'Opciones',
    orders: 'Pedidos',
    origin: 'Origen',
    parentId: 'Categoría superior',
    password: 'Contraseña',
    passwordLink: 'Enlace de contraseña',
    phone: 'Teléfono',
    position: 'Orden',
    posterMediaId: 'Imagen de tapa',
    primaryLink: 'Botón principal',
    province: 'Provincia',
    publishedAt: 'Fecha de publicación',
    question: 'Pregunta',
    rating: 'Puntaje',
    relations: 'Relacionados',
    requiresMeasures: 'Pide medidas',
    reviewedAt: 'Fecha',
    role: 'Rol',
    secondaryLink: 'Segundo botón',
    seoDescription: 'Resumen para buscadores',
    seoTitle: 'Título para buscadores',
    series: 'Serie',
    showsPrice: 'Muestra el precio',
    site: 'Sitio',
    slug: 'Dirección',
    socialLinks: 'Redes sociales',
    socialNetwork: 'Red social',
    source: 'Origen',
    sourceUrl: 'Enlace a la reseña',
    specifications: 'Especificaciones',
    status: 'Estado',
    subtitle: 'Bajada',
    summary: 'Resumen',
    swatchMediaId: 'Muestra',
    text: 'Texto',
    tier: 'Gama',
    title: 'Título',
    toPath: 'Dirección nueva',
    topic: 'Tema',
    type: 'Tipo',
    unit: 'Unidad',
    variants: 'Variantes y precios',
    videoMediaId: 'Video',
    websiteUrl: 'Sitio web',
    whatsapp: 'WhatsApp',
    year: 'Año'
};

const VALUE_LABELS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
    site: SITE_LABELS,
    role: ROLE_LABELS,
    status: {
        ...ORDER_STATUS_LABELS,
        ...PUBLICATION_STATUS_LABELS,
        // `new` is shared with the orders, so it says the same for both.
        answered: 'Respondida',
        pending: 'Pendiente',
        ready: 'Listo'
    },
    tier: LINE_TIER_LABELS,
    type: ATTRIBUTE_TYPE_LABELS,
    origin: REDIRECT_ORIGIN_LABELS,
    source: REVIEW_SOURCE_LABELS,
    socialNetwork: SOCIAL_NETWORK_LABELS,
    kind: { ...NEWS_KIND_LABELS, ...BRANCH_KIND_LABELS },
    format: { csv: 'CSV', pdf: 'PDF' },
    password: { changed: 'Cambiada' },
    passwordLink: { created: 'Creado' }
};

const translate = ({
    labels,
    value
}: {
    readonly labels: Readonly<Record<string, string>>;
    readonly value: string | null;
}) => (value !== null && Object.hasOwn(labels, value) ? (labels[value] ?? value) : value);

const ID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;
const INSTANT = /^\d{4}-\d\d-\d\dT[\d:.]+(Z|[+-]\d\d:?\d\d)$/;

function describeValue({ field, value }: { readonly field: string; readonly value: unknown }) {
    if (value === null || value === undefined || value === '') return 'Vacío';
    if (typeof value === 'boolean') return value ? 'Sí' : 'No';
    // Without the limit, two nearby coordinates would look the same.
    if (typeof value === 'number') {
        return value.toLocaleString('es-AR', { useGrouping: false, maximumFractionDigits: 20 });
    }
    if (typeof value === 'string') {
        // The code only tells one from another: the name is not kept.
        if (ID.test(value)) return `Código ${value.slice(0, 8)}`;
        if (INSTANT.test(value)) return formatDateTime({ value });
        return translate({ labels: VALUE_LABELS[field] ?? {}, value }) ?? value;
    }
    if (!Array.isArray(value)) return describeObject(value);
    if (value.length === 0) return 'Ninguno';
    const isText = value.every((item) => typeof item === 'string' && !ID.test(item));
    if (isText) return value.join('\n');
    return value.length === 1 ? '1 elemento' : `${value.length} elementos`;
}

const describeObject = (value: object): string =>
    Object.values(value)
        .filter((item) => typeof item === 'string' || typeof item === 'number')
        .join(', ');

/** One field of an event, ready to be read. */
export interface DescribedChange {
    readonly label: string;
    /** Explanation when the two values would not say anything. */
    readonly note?: string;
    readonly from: string;
    readonly to: string;
}

/** Changed fields of an event with their previous and new values. */
export function describeChanges({
    changes
}: Pick<AuditEventResponse, 'changes'>): readonly DescribedChange[] {
    return Object.entries(changes ?? {}).map(([field, { from, to }]) => {
        const label = FIELD_LABELS[field] ?? field;
        const texts = {
            label,
            from: describeValue({ field, value: from }),
            to: describeValue({ field, value: to })
        };
        if (isSame(from ?? null, to ?? null)) {
            return { ...texts, note: 'Cambió. Por privacidad no se guarda el contenido.' };
        }
        // For example, the same number of variants with another price.
        if (texts.from === texts.to) return { ...texts, note: `Cambió: ${texts.to}.` };
        return texts;
    });
}
