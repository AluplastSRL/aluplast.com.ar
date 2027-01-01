import {
    type BranchPublicResponse,
    buildPagePath,
    type FaqPublicResponse,
    type MediaPublic,
    type NewsItemPublicResponse,
    type ProductPublicResponse,
    toPlainText
} from '@repo/schemas';
import type { NavigationLink } from './navigation.ts';
import type { SiteData } from './site.ts';

/** Description of something for search engines, with the vocabulary of schema.org. */
export type StructuredData = Readonly<Record<string, unknown>>;

interface WithWebUrl {
    /** Public origin of the site, such as `https://www.ejemplo.com`. */
    readonly webUrl: string;
}

const organizationId = (webUrl: string): string => `${webUrl}/#empresa`;

/** Leaves out what is not known, instead of saying that it is empty. */
const known = (data: Readonly<Record<string, unknown>>): StructuredData =>
    Object.fromEntries(
        Object.entries(data).filter(
            ([, value]) =>
                value !== null &&
                value !== undefined &&
                value !== '' &&
                !(Array.isArray(value) && value.length === 0)
        )
    );

const imagesOf = (media: readonly MediaPublic[]): string[] =>
    media.filter(({ kind }) => kind === 'image').map(({ url }) => url);

/** The company and its site, with what was loaded in the panel. */
export function companyData({
    site,
    webUrl,
    logoUrl
}: WithWebUrl & {
    readonly site: Pick<SiteData, 'contents' | 'branches'>;
    readonly logoUrl: string;
}): StructuredData {
    const { contact, home_seo: seo } = site.contents;
    const company = known({
        '@type': 'Organization',
        '@id': organizationId(webUrl),
        name: 'Aluplast',
        url: `${webUrl}/`,
        logo: logoUrl,
        description: seo?.seoDescription,
        telephone: contact?.phone,
        email: contact?.email,
        address: contact?.address,
        sameAs: (contact?.socialLinks ?? []).map(({ url }) => url),
        location: site.branches.map(({ slug }) => ({ '@id': branchId({ slug, webUrl }) }))
    });
    const website = {
        '@type': 'WebSite',
        '@id': `${webUrl}/#sitio`,
        name: 'Aluplast',
        url: `${webUrl}/`,
        inLanguage: 'es-AR',
        publisher: { '@id': organizationId(webUrl) }
    };
    return { '@context': 'https://schema.org', '@graph': [company, website] };
}

const branchId = ({ slug, webUrl }: WithWebUrl & { readonly slug: string }): string =>
    `${webUrl}${buildPagePath({ kind: 'branch', slug })}#local`;

/** Factory or showroom. The opening hours are free text, so they are only shown in the page. */
export function branchData({
    branch,
    webUrl
}: WithWebUrl & { readonly branch: BranchPublicResponse }): StructuredData {
    const { latitude, longitude, slug } = branch;
    return known({
        '@context': 'https://schema.org',
        '@type': branch.kind === 'factory' ? 'LocalBusiness' : 'Store',
        '@id': branchId({ slug, webUrl }),
        name: `Aluplast, ${branch.name}`,
        url: `${webUrl}${buildPagePath({ kind: 'branch', slug })}`,
        image: branch.cover ? imagesOf([branch.cover]) : null,
        telephone: branch.phone,
        email: branch.email,
        hasMap: branch.mapsUrl,
        address: known({
            '@type': 'PostalAddress',
            streetAddress: branch.address,
            addressLocality: branch.locality,
            addressRegion: branch.province,
            addressCountry: 'AR'
        }),
        geo:
            latitude === null || longitude === null
                ? null
                : { '@type': 'GeoCoordinates', latitude, longitude },
        parentOrganization: { '@id': organizationId(webUrl) }
    });
}

/** Product. It has no offer: the reference price is not a sale and there is no online payment. */
export function productData({
    product,
    category,
    description,
    webUrl
}: WithWebUrl & {
    readonly product: ProductPublicResponse;
    readonly category: string | null;
    readonly description: string;
}): StructuredData {
    return known({
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: product.name,
        url: `${webUrl}${buildPagePath({ kind: 'product', slug: product.slug })}`,
        description,
        category,
        image: imagesOf(product.media.map(({ media }) => media)),
        brand: { '@type': 'Brand', name: 'Aluplast' },
        manufacturer: { '@id': organizationId(webUrl) }
    });
}

/** News item with its own page. */
export function newsData({
    item,
    description,
    webUrl
}: WithWebUrl & {
    readonly item: NewsItemPublicResponse;
    readonly description: string;
}): StructuredData {
    return known({
        '@context': 'https://schema.org',
        '@type': 'NewsArticle',
        headline: item.title,
        description,
        image: imagesOf(item.media),
        datePublished: item.publishedAt,
        inLanguage: 'es-AR',
        author: { '@type': 'Organization', name: 'Aluplast', url: `${webUrl}/` },
        publisher: { '@id': organizationId(webUrl) }
    });
}

/** Where a page is inside the site. */
export function breadcrumbData({
    links,
    webUrl
}: WithWebUrl & { readonly links: readonly NavigationLink[] }): StructuredData {
    return {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: links.map(({ name, href }, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name,
            item: new URL(href, webUrl).href
        }))
    };
}

/** Questions that the page shows, with their answers. */
export function faqData({ faqs }: { readonly faqs: readonly FaqPublicResponse[] }): StructuredData {
    return {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faqs.map(({ question, answer }) => ({
            '@type': 'Question',
            name: question,
            acceptedAnswer: { '@type': 'Answer', text: toPlainText({ markdown: answer }) }
        }))
    };
}

/** Text that goes inside the page. Nothing in the data can close the element that holds it. */
export const serialize = (data: StructuredData): string =>
    JSON.stringify(data).replaceAll('<', '\\u003c');
