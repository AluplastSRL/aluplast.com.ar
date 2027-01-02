import type {
    AttributeType,
    BranchKind,
    EmailKind,
    EmailStatus,
    LineTier,
    MeasureUnit,
    NewsKind,
    ProductMediaRole,
    ProductRelationKind,
    PublicationStatus,
    RedirectOrigin,
    ReviewSource,
    SocialNetwork,
    UserRole,
    UserStatus,
    VariantAvailability
} from '@repo/schemas';

export const ROLE_LABELS: Readonly<Record<UserRole, string>> = {
    admin: 'Administrador',
    user: 'Contenidos',
    comercial: 'Comercial'
};

export const ROLE_DESCRIPTIONS: Readonly<Record<UserRole, string>> = {
    admin: 'Acceso completo, incluidos usuarios y papelera.',
    user: 'Productos, archivos y contenido de los sitios. No ve pedidos ni consultas.',
    comercial: 'Pedidos y consultas. Ve los productos, pero no los modifica.'
};

export const USER_STATUS_LABELS: Readonly<Record<UserStatus, string>> = {
    active: 'Activo',
    invited: 'Invitado',
    disabled: 'Desactivado'
};

export const PUBLICATION_STATUS_LABELS: Readonly<Record<PublicationStatus, string>> = {
    draft: 'Borrador',
    published: 'Publicado',
    archived: 'Archivado'
};

export const LINE_TIER_LABELS: Readonly<Record<LineTier, string>> = {
    low: 'Baja',
    medium: 'Media',
    high: 'Alta'
};

export const ATTRIBUTE_TYPE_LABELS: Readonly<Record<AttributeType, string>> = {
    option: 'Lista de opciones',
    boolean: 'Sí o no',
    number: 'Número'
};

export const AVAILABILITY_LABELS: Readonly<Record<VariantAvailability, string>> = {
    available: 'Disponible',
    consult_only: 'A consultar',
    unavailable: 'No disponible'
};

export const MEASURE_UNIT_LABELS: Readonly<Record<MeasureUnit, string>> = {
    mm: 'mm',
    cm: 'cm',
    m: 'm',
    kg: 'kg',
    deg: '°'
};

export const MEDIA_ROLE_LABELS: Readonly<Record<ProductMediaRole, string>> = {
    gallery: 'Galería',
    render: 'Renders',
    operation_video: 'Videos de funcionamiento',
    instructions: 'Instructivos',
    datasheet: 'Fichas técnicas'
};

export const RELATION_KIND_LABELS: Readonly<Record<ProductRelationKind, string>> = {
    recommended: 'Recomendados',
    complementary: 'Complementarios',
    compatible: 'Compatibles'
};

export const NEWS_KIND_LABELS: Readonly<Record<NewsKind, string>> = {
    article: 'Artículo propio',
    social_post: 'Publicación de una red'
};

export const SOCIAL_NETWORK_LABELS: Readonly<Record<SocialNetwork, string>> = {
    facebook: 'Facebook',
    instagram: 'Instagram',
    youtube: 'YouTube',
    tiktok: 'TikTok'
};

export const BRANCH_KIND_LABELS: Readonly<Record<BranchKind, string>> = {
    factory: 'Fábrica',
    showroom: 'Salón de ventas'
};

export const REVIEW_SOURCE_LABELS: Readonly<Record<ReviewSource, string>> = {
    google: 'Google',
    manual: 'Recibida directamente'
};

export const REDIRECT_ORIGIN_LABELS: Readonly<Record<RedirectOrigin, string>> = {
    automatic: 'Automática',
    manual: 'Manual'
};

export const EMAIL_KIND_LABELS: Readonly<Record<EmailKind, string>> = {
    order_notification: 'Aviso de pedido',
    order_copy: 'Copia al cliente',
    user_invitation: 'Invitación',
    password_reset: 'Recuperación de contraseña',
    inquiry_notification: 'Aviso de consulta'
};

export const EMAIL_STATUS_LABELS: Readonly<Record<EmailStatus, string>> = {
    pending: 'Pendiente',
    sent: 'Enviado',
    failed: 'Fallido'
};
