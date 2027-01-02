import {
    type BranchPublicResponse,
    type CategoryPublicResponse,
    defaultSeo,
    type MediaPublic,
    type NewsItemPublicResponse,
    type ProductPublicResponse,
    type ProjectPublicResponse,
    type ServicePublicResponse
} from '@repo/schemas';
import { fullAddress } from './content.ts';
import { formatCount, formatList } from './format.ts';

const SITE_NAME = 'Aluplast';
/** A result of a search engine usually cuts what comes after this. */
const MAX_TITLE = 65;
/** With less than this, a text does not explain a page by itself. */
const MIN_DESCRIPTION = 50;

/** What search engines and social networks show of a page. */
export interface PageMeta {
    readonly title: string;
    readonly description: string;
}

/** What the panel can store for any page. */
interface WrittenSeo {
    readonly seoTitle: string | null;
    readonly seoDescription: string | null;
}

/** Title of a page. `detail` only goes if there is room, and the page number from the second. */
export function pageTitle({
    name,
    detail = null,
    page = 1
}: {
    readonly name: string;
    readonly detail?: string | null;
    readonly page?: number;
}): string {
    const numbered = page > 1 ? `${name}, página ${page}` : name;
    const withDetail = `${numbered} | ${detail} | ${SITE_NAME}`;
    return detail !== null && withDetail.length <= MAX_TITLE
        ? withDetail
        : `${numbered} | ${SITE_NAME}`;
}

/** What was written in the panel or, without it, what the page itself says. */
function metaOf({
    seo,
    name,
    detail,
    page,
    text,
    fallback
}: {
    readonly seo: WrittenSeo;
    readonly name: string;
    readonly detail?: string | null | undefined;
    readonly page?: number | undefined;
    readonly text: string | null;
    readonly fallback: string;
}): PageMeta {
    const own = defaultSeo({ name, texts: [text] }).description ?? '';
    const described = own.length < MIN_DESCRIPTION ? fallback : own;
    return {
        title: pageTitle({
            name: seo.seoTitle ?? name.trim(),
            detail: seo.seoTitle === null ? (detail ?? null) : null,
            page: page ?? 1
        }),
        description:
            seo.seoDescription ?? defaultSeo({ name, texts: [described] }).description ?? ''
    };
}

const hasPictures = (media: readonly MediaPublic[]): boolean =>
    media.some(({ kind }) => kind === 'image');

/** Category of the catalog. */
export function categoryMeta({
    category,
    categories,
    page
}: {
    readonly category: CategoryPublicResponse;
    readonly categories: readonly CategoryPublicResponse[];
    readonly page: number;
}): PageMeta {
    const children = categories.filter(
        ({ parentId, productCount }) => parentId === category.id && productCount > 0
    );
    const parent = categories.find(({ id }) => id === category.parentId);
    const inside =
        children.length > 0 ? ` en ${formatList({ items: children.map(({ name }) => name) })}` : '';
    return metaOf({
        seo: category,
        name: category.name,
        detail: parent?.name,
        page,
        text: category.description,
        fallback: `${category.name} de Aluplast: ${formatCount({ total: category.productCount })}${inside}. Vea cada uno y arme su pedido de presupuesto en línea.`
    });
}

/** Product. */
export const productMeta = ({
    product,
    category
}: {
    readonly product: ProductPublicResponse;
    readonly category: string | null;
}): PageMeta =>
    metaOf({
        seo: product,
        name: product.name,
        detail: category,
        text: product.description,
        fallback: `${product.name}${category === null ? '' : ` (${category})`}, de Aluplast. ${hasPictures(product.media.map(({ media }) => media)) ? 'Vea las fotos y pida' : 'Pida'} un presupuesto en línea.`
    });

/** Work done. */
export const projectMeta = ({ project }: { readonly project: ProjectPublicResponse }): PageMeta =>
    metaOf({
        seo: project,
        name: project.title,
        detail: 'Proyectos',
        text: project.description,
        fallback: `${project.title}: obra con aberturas y cerramientos de Aluplast.${hasPictures(project.media) ? ' Vea las fotos.' : ''}`
    });

/** News item with its own page. */
export const newsMeta = ({ item }: { readonly item: NewsItemPublicResponse }): PageMeta =>
    metaOf({
        seo: item,
        name: item.title,
        detail: 'Noticias',
        text: item.summary ?? item.body,
        fallback: `${item.title}. Noticia de Aluplast.`
    });

/** Service. */
export const serviceMeta = ({ service }: { readonly service: ServicePublicResponse }): PageMeta =>
    metaOf({
        seo: service,
        name: service.name,
        detail: 'Servicios',
        text: service.summary ?? service.description,
        fallback: `${service.name}: servicio de Aluplast para su obra.`
    });

/** Factory or showroom. */
export function branchMeta({ branch }: { readonly branch: BranchPublicResponse }): PageMeta {
    const phone = branch.phone === null ? '' : ` Teléfono ${branch.phone}.`;
    return metaOf({
        seo: branch,
        name: branch.name,
        detail: `${branch.locality}, ${branch.province}`,
        text: branch.description,
        fallback: `${branch.name} de Aluplast: ${fullAddress(branch)}.${phone} Aberturas y cerramientos de aluminio y PVC a medida.`
    });
}
