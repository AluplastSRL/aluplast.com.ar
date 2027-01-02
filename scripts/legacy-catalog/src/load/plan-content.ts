import {
    type BranchInsert,
    type FaqInsert,
    type NewsItemInsert,
    type PartnerInsert,
    type ProjectInsert,
    type ServiceInsert,
    type Site,
    type SiteContentData,
    socialNetworkSchema
} from '@repo/schemas';
import type { ContentRecord } from '../schemas.ts';
import { ORIGIN } from '../urls.ts';
import type { Manifests } from './manifests.ts';
import { planFaqs } from './plan-faqs.ts';
import { partnerDetails } from './plan-partners.ts';
import { toPostSlug, toSlug } from './text.ts';

export interface PlannedProject {
    readonly values: ProjectInsert;
    /** Images and YouTube videos, in order. */
    readonly mediaUrls: readonly string[];
}

export interface PlannedService {
    readonly values: Omit<ServiceInsert, 'coverMediaId'>;
    readonly coverUrl: string | null;
}

export interface PlannedPartner {
    readonly values: Omit<PartnerInsert, 'logoMediaId'>;
    readonly logoUrl: string;
}

/** Fixed block of a site. Its image, if there is one, goes in `imageMediaId`. */
export type PlannedBlock = {
    [Key in keyof SiteContentData]: {
        readonly site: Site;
        readonly key: Key;
        readonly data: SiteContentData[Key];
        readonly imageUrl: string | null;
    };
}[keyof SiteContentData];

export interface ContentPlan {
    readonly projects: readonly PlannedProject[];
    readonly news: readonly NewsItemInsert[];
    readonly services: readonly PlannedService[];
    readonly branches: readonly BranchInsert[];
    readonly partners: readonly PlannedPartner[];
    readonly faqs: readonly FaqInsert[];
    readonly blocks: readonly PlannedBlock[];
}

const MONTHS = [
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre'
];

/** Text of a field of the extracted data, or `null`. */
const textOf = (record: ContentRecord, field: string): string | null => {
    const value = record.data[field];
    return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
};

/** Noon of a date such as «01 de diciembre de 2026» in Argentina, or `null`. */
export function parseDate({ text }: { readonly text: string | null }): string | null {
    const match = /^(\d{1,2}) de ([a-z]+) de (\d{4})$/.exec(text ?? '');
    const month = MONTHS.indexOf(match?.[2] ?? '');
    if (match === null || month < 0) return null;
    return new Date(Date.UTC(Number(match[3]), month, Number(match[1]), 15)).toISOString();
}

const isYoutube = (url: string): boolean => new URL(url).hostname === 'www.youtube.com';

function toProject({
    record,
    position,
    assets
}: {
    readonly record: ContentRecord;
    readonly position: number;
    readonly assets: Manifests['assets'];
}): PlannedProject {
    const { sourceUrl, title, mediaUrls } = record;
    const videos = assets
        .filter(({ url, usedBy }) => usedBy.includes(sourceUrl) && isYoutube(url))
        .map(({ url }) => url);
    return {
        values: {
            site: 'institutional',
            title,
            slug: textOf(record, 'slug') ?? toSlug({ text: title }),
            description: textOf(record, 'description'),
            legacyUrl: sourceUrl,
            position
        },
        mediaUrls: [...new Set([...mediaUrls, ...videos])]
    };
}

function toBranch({
    record,
    position
}: {
    readonly record: ContentRecord;
    readonly position: number;
}): BranchInsert {
    const address = textOf(record, 'address');
    // «RP20, E2826 Urdinarrain, Entre Ríos»: the town comes before the province.
    const [, locality, province] =
        /(?:^|, )(?:[A-Z]\d{4} )?([^,]+), ([^,]+)$/.exec(address ?? '') ?? [];
    if (!locality || !province) throw new Error(`Branch without town: ${record.title}`);
    return {
        kind: record.title.startsWith('Planta') ? 'factory' : 'showroom',
        name: record.title,
        slug: toSlug({ text: record.title }),
        address,
        locality,
        province,
        phone: textOf(record, 'phoneRaw'),
        position
    };
}

/** The page alternates the name and the text of each service, after its two titles. */
function planServices(page: ContentRecord): PlannedService[] {
    const texts = Array.isArray(page.data.textBlocks) ? page.data.textBlocks.map(String) : [];
    const covers = page.mediaUrls.filter((url) => url.includes('/images/servicios/'));
    return covers.map((coverUrl, position) => {
        const name = texts[2 + position * 2];
        const description = texts[3 + position * 2];
        if (!name || !description) throw new Error('The services page changed its shape');
        const slug = toSlug({ text: name });
        return {
            values: { site: 'institutional', name, slug, description, position },
            coverUrl
        };
    });
}

function planContact(content: Manifests['content']): PlannedBlock {
    const links = content.filter(({ type }) => type === 'contact');
    const hrefOf = (title: string): string | null => {
        const record = links.find((link) => link.title === title);
        return record === undefined ? null : textOf(record, 'href');
    };
    const factory = content.find(
        ({ type, title }) => type === 'branch' && title.startsWith('Planta')
    );
    return {
        site: 'institutional',
        key: 'contact',
        data: {
            phone: hrefOf('Llamar')?.replace('tel:', '') ?? null,
            whatsapp: hrefOf('WhatsApp')?.replace('https://wa.me/', '') ?? null,
            email: null,
            address: factory === undefined ? null : textOf(factory, 'address'),
            socialLinks: links.flatMap((link) => {
                const network = socialNetworkSchema.safeParse(link.title.toLowerCase());
                const url = textOf(link, 'href');
                return network.success && url !== null ? [{ network: network.data, url }] : [];
            })
        },
        imageUrl: null
    };
}

function planBlocks({ content }: Manifests): PlannedBlock[] {
    const pageOf = (path: string): ContentRecord => {
        const page = content.find(
            ({ type, sourceUrl }) => type === 'page' && sourceUrl === `${ORIGIN}${path}`
        );
        if (page === undefined) throw new Error(`Missing page: ${path}`);
        return page;
    };
    const textAfter = (page: ContentRecord, start: string): [string, string | null] => {
        const texts = Array.isArray(page.data.textBlocks) ? page.data.textBlocks.map(String) : [];
        const index = texts.findIndex((text) => text.startsWith(start));
        const title = texts[index];
        if (title === undefined) throw new Error(`Missing text: ${start}`);
        return [title, texts[index + 1] ?? null];
    };
    const home = pageOf('/');
    const design = pageOf('/aluplast-design');
    const [homeTitle] = textAfter(home, 'Aluplast | ');
    const [bannerTitle, bannerText] = textAfter(home, 'Diseño en aluminio');
    const [designTitle, designText] = textAfter(design, 'Muebles de aluminio');
    const links = { videoMediaId: null, primaryLink: null, secondaryLink: null };
    const imageOf = (name: string): string | null =>
        home.mediaUrls.find((url) => url.includes(name)) ?? null;
    return [
        {
            site: 'institutional',
            key: 'hero',
            data: { title: homeTitle, subtitle: null, imageMediaId: null, ...links },
            imageUrl: imageOf('Banner_')
        },
        {
            site: 'design',
            key: 'hero',
            data: { title: designTitle, subtitle: designText, imageMediaId: null, ...links },
            imageUrl: null
        },
        {
            site: 'institutional',
            key: 'design_banner',
            data: { title: bannerTitle, text: bannerText, imageMediaId: null, link: null },
            imageUrl: imageOf('aluplast_design')
        },
        ...([home, design] as const).map(
            (page, index): PlannedBlock => ({
                site: index === 0 ? 'institutional' : 'design',
                key: 'home_seo',
                data: { seoTitle: page.title, seoDescription: textOf(page, 'description') },
                imageUrl: null
            })
        ),
        planContact(content)
    ];
}

/** Content of the old site with the shapes of the API. What it did not publish stays empty. */
export function planContent({ manifests }: { readonly manifests: Manifests }): ContentPlan {
    const { content, assets } = manifests;
    const ofType = (type: ContentRecord['type']) => content.filter((item) => item.type === type);
    const services = ofType('page').find(({ mediaUrls }) =>
        mediaUrls.some((url) => url.includes('/images/servicios/1-'))
    );
    return {
        projects: ofType('project').map((record, position) =>
            toProject({ record, position, assets })
        ),
        // Their images are not loaded: the addresses of Facebook expire.
        news: ofType('news').map((record) => ({
            kind: 'social_post',
            site: 'institutional',
            title: record.title.trim(),
            slug: toPostSlug({ title: record.title }),
            socialNetwork: 'facebook',
            externalUrl: textOf(record, 'externalUrl') ?? record.sourceUrl,
            summary: textOf(record, 'text'),
            publishedAt: parseDate({ text: textOf(record, 'dateRaw') })
        })),
        services: services === undefined ? [] : planServices(services),
        branches: ofType('branch').map((record, position) => toBranch({ record, position })),
        partners: ofType('partner').flatMap(({ mediaUrls: [logoUrl] }, position) =>
            logoUrl === undefined
                ? []
                : [{ values: { ...partnerDetails({ logoUrl }), position }, logoUrl }]
        ),
        faqs: planFaqs(),
        blocks: planBlocks(manifests)
    };
}
