import type {
    AttributeType,
    LineTier,
    PublicationStatus,
    UserRole,
    UserStatus
} from '@repo/schemas';

export const ROLE_LABELS: Readonly<Record<UserRole, string>> = {
    admin: 'Administrador',
    user: 'Contenidos',
    comercial: 'Comercial'
};

export const ROLE_DESCRIPTIONS: Readonly<Record<UserRole, string>> = {
    admin: 'Acceso completo, incluidos usuarios y papelera.',
    user: 'Productos, archivos y contenido de los sitios. No ve pedidos.',
    comercial: 'Pedidos. Ve los productos, pero no los modifica.'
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
