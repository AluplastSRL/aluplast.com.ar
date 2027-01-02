/** Name, summary for search engines and introduction of a page that is not loaded in the panel. */
export interface PageText {
    readonly title: string;
    readonly seoTitle: string;
    readonly description: string;
    readonly introduction?: string;
}

/** Texts of the fixed pages. They only say what the site itself shows. */
export const PAGE_TEXTS = {
    catalog: {
        title: 'Catálogo',
        seoTitle: 'Catálogo de aberturas de aluminio y PVC',
        description:
            'Ventanas, puertas, mamparas, barandas, vidrios y cortinas de Aluplast. Filtre por categoría o línea y arme su pedido de presupuesto en línea.'
    },
    finishes: {
        title: 'Colores',
        seoTitle: 'Colores de aluminio y telas',
        description:
            'Colores de la estructura y telas de las aberturas y cortinas Aluplast, con su serie y su terminación. Cada producto indica cuáles ofrece.',
        introduction: 'Terminaciones de la estructura y telas. Cada producto indica cuáles ofrece.'
    },
    projects: {
        title: 'Proyectos',
        seoTitle: 'Obras con aberturas de aluminio y PVC',
        description:
            'Obras con aberturas, fachadas vidriadas y cerramientos de Aluplast: casas, edificios, locales y oficinas, con sus fotos y su descripción.',
        introduction: 'Obras con aberturas y cerramientos de Aluplast.'
    },
    services: {
        title: 'Servicios',
        seoTitle: 'Servicios: asesoramiento, fabricación e instalación',
        description:
            'Asesoramiento profesional, fabricación, seguimiento de obra, logística e instalación de aberturas de aluminio y PVC a medida.',
        introduction: 'Acompañamos la obra desde la primera consulta hasta la instalación.'
    },
    news: {
        title: 'Noticias',
        seoTitle: 'Noticias',
        description:
            'Últimas publicaciones de Aluplast y de sus redes: obras terminadas, productos nuevos y actividades de la fábrica.',
        introduction: 'Últimas publicaciones de Aluplast y de sus redes'
    },
    branches: {
        title: 'Fábrica y sucursales',
        seoTitle: 'Fábrica y showrooms en Entre Ríos',
        description:
            'Dirección y teléfono de la fábrica de Aluplast en Urdinarrain y de sus showrooms en Entre Ríos. Elija el más cercano y vea cómo llegar.',
        introduction: 'Visite la fábrica o el showroom más cercano.'
    },
    about: {
        title: 'Nosotros',
        seoTitle: 'Nosotros',
        description:
            'Quiénes somos: la empresa que fabrica las aberturas Aluplast, su trayectoria, sus clientes y sus sucursales.'
    },
    contact: {
        title: 'Contacto',
        seoTitle: 'Contacto: WhatsApp, teléfono y sucursales',
        description:
            'Envíe su consulta a Aluplast, comuníquese por WhatsApp o teléfono, visite la fábrica o una sucursal, o arme su pedido en línea.',
        introduction: 'Cuéntenos qué necesita. También puede armar el pedido en línea.'
    },
    order: {
        title: 'Mi pedido',
        seoTitle: 'Mi pedido',
        description: 'Revise los productos elegidos y envíe su pedido de presupuesto a Aluplast.'
    }
} as const satisfies Record<string, PageText>;
