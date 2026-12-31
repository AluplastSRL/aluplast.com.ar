import { SITE_CONTENT_KEYS, type Site, type SiteContentKey } from '@repo/schemas';

const BOTH: readonly Site[] = ['institutional', 'design'];
const INSTITUTIONAL: readonly Site[] = ['institutional'];

/** What is known of a fixed block without loading its form. */
export interface BlockInfo {
    readonly title: string;
    readonly description: string;
    /** Sites that show it. */
    readonly sites: readonly Site[];
}

/** Name of each fixed block. Its fields are in `blocks.tsx`, which is heavier. */
export const BLOCK_INFO: Readonly<Record<SiteContentKey, BlockInfo>> = {
    hero: {
        title: 'Portada',
        description: 'Lo primero que se ve al entrar: video o imagen, título y botones.',
        sites: BOTH
    },
    track_record: {
        title: 'Trayectoria',
        description: 'Cifras de la empresa, como años, personas y superficie.',
        sites: BOTH
    },
    design_banner: {
        title: 'Presentación de Design',
        description: 'Sección del inicio institucional que lleva a Aluplast Design.',
        sites: INSTITUTIONAL
    },
    factory_video: {
        title: 'Video de la fábrica',
        description: 'Video del interior de la fábrica.',
        sites: BOTH
    },
    about: {
        title: 'Quiénes somos',
        description: 'Presentación de la empresa.',
        sites: BOTH
    },
    contact: {
        title: 'Contacto',
        description: 'Teléfonos, correo, domicilio y redes sociales.',
        sites: BOTH
    },
    order_messages: {
        title: 'Textos del pedido',
        description: 'Lo que se lee antes y después de enviar un pedido de presupuesto.',
        sites: BOTH
    },
    home_seo: {
        title: 'Inicio en los buscadores',
        description: 'Título y resumen de la página de inicio en Google y otros buscadores.',
        sites: BOTH
    }
};

/** Blocks that one site shows, in the order of the list. */
export const blocksOf = ({ site }: { readonly site: Site }): readonly SiteContentKey[] =>
    SITE_CONTENT_KEYS.filter((key) => BLOCK_INFO[key].sites.includes(site));
