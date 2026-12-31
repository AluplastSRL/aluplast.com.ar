import type { CustomerType, FinishKind, OrderOutcome, OrderStatus, Site } from '../enums.ts';

/** Texts in Spanish shared by the panel and the exported files. */
export const SITE_LABELS: Readonly<Record<Site, string>> = {
    institutional: 'Aluplast Aberturas',
    design: 'Aluplast Design'
};

export const ORDER_STATUS_LABELS: Readonly<Record<OrderStatus, string>> = {
    new: 'Nuevo',
    in_progress: 'En seguimiento',
    closed: 'Cerrado'
};

export const ORDER_OUTCOME_LABELS: Readonly<Record<OrderOutcome, string>> = {
    sale: 'Venta',
    no_sale: 'No venta',
    discarded: 'Descartado'
};

export const CUSTOMER_TYPE_LABELS: Readonly<Record<CustomerType, string>> = {
    individual: 'Particular',
    company: 'Empresa'
};

export const FINISH_KIND_LABELS: Readonly<Record<FinishKind, string>> = {
    structure: 'Estructura',
    fabric: 'Tela'
};
