import type { Catalog, UrlKind } from './schemas.ts';

/** Only origin the extractor may contact. */
export const ORIGIN = 'https://aluplast.com.ar';
/** Base path of each catalog. */
export const CATALOG_PATHS: Readonly<Record<Catalog, string>> = {
    institutional: '/catalogo-de-aluminio-y-pvc',
    design: '/aluplast-design/catalogo'
};
const { institutional: INSTITUTIONAL, design: DESIGN } = CATALOG_PATHS;
const ASSET_PREFIXES = ['/_next/', '/media/', '/images/', '/img/', '/api-data/', '/api/'];
const FILE = /\.(?!html$)[a-z0-9]{2,5}$/i;

/** Resolves a link to a crawlable page URL, or null when it is out of scope. */
export const toPageUrl = (input: {
    readonly href: string;
    readonly base: string;
}): string | null => {
    const url = URL.canParse(input.href, input.base) ? new URL(input.href, input.base) : null;
    if (url === null || url.origin !== ORIGIN) {
        return null;
    }
    if (
        ASSET_PREFIXES.some((prefix) => url.pathname.startsWith(prefix)) ||
        FILE.test(url.pathname)
    ) {
        return null;
    }
    const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;
    return `${ORIGIN}${path}`;
};

/** Resolves an asset reference to an absolute URL. */
export const toAssetUrl = ({ src }: { readonly src: string }): string => new URL(src, ORIGIN).href;

/** Catalog that owns a URL, or null for non-catalog pages. */
export const catalogOf = ({ url }: { readonly url: string }): Catalog | null => {
    const path = new URL(url).pathname;
    if (path.startsWith(DESIGN)) {
        return 'design';
    }
    return path.startsWith(INSTITUTIONAL) ? 'institutional' : null;
};

/** Classifies a page by its path. */
export const classifyUrl = ({ url }: { readonly url: string }): UrlKind => {
    const path = new URL(url).pathname;
    if (path === '/') {
        return 'home';
    }
    if (path === INSTITUTIONAL || path === DESIGN) {
        return 'catalog';
    }
    if (catalogOf({ url }) !== null) {
        return path.endsWith('.html') ? 'product' : 'category';
    }
    if (path.startsWith('/nuestro-trabajo/tipo/')) {
        return 'project_type';
    }
    if (path.startsWith('/nuestro-trabajo/')) {
        return 'project';
    }
    return path === '/ultimas-noticias-aluplast' ? 'news' : 'page';
};
