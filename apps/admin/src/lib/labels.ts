import type { UserRole, UserStatus } from '@repo/schemas';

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
