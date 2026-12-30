import { type HTMLElement, parse } from 'node-html-parser';
import { z } from 'zod';
import { extractFlightStream, readJsonAfter, readTextRows, resolveTextRef } from './flight.ts';
import { cleanText, htmlToText, parsePageMeta } from './parse-product.ts';
import { type ContentRecord, contentRecordSchema } from './schemas.ts';
import { sha256 } from './store.ts';
import { classifyUrl, ORIGIN, toAssetUrl } from './urls.ts';

/** Fetched page to extract content from. */
export interface PageInput {
    readonly url: string;
    readonly html: string;
    readonly fetchedAt: string;
}

type Draft = Pick<ContentRecord, 'type' | 'title' | 'data'> &
    Partial<Pick<ContentRecord, 'mediaUrls' | 'issues'>>;

const projectSchema = z.object({
    id: z.number().int(),
    title: z.string(),
    slug: z.string(),
    description: z.string().nullish(),
    images: z
        .array(z.object({ s3Url: z.string().nullish(), url: z.string().nullish() }))
        .default([]),
    projectType: z.object({ name: z.string(), slug: z.string() }).nullish()
});

const textOf = (element: HTMLElement | null | undefined): string =>
    element ? cleanText({ value: element.text }) : '';

const imagesIn = (element: HTMLElement): string[] => [
    ...new Set(
        element
            .querySelectorAll('img')
            .map((image) => image.getAttribute('src') ?? '')
            .filter((src) => src !== '' && !src.startsWith('data:'))
            .map((src) => toAssetUrl({ src }))
    )
];

/** Project page. The payload also holds an internal customer record, which is left out. */
const parseProject = ({ html }: PageInput): Draft[] => {
    const stream = extractFlightStream({ html });
    const project = projectSchema.parse(readJsonAfter({ stream, marker: '"project":' }));
    const description = resolveTextRef({
        rows: readTextRows({ stream }),
        value: project.description ?? null
    });
    const text = description === null ? '' : htmlToText({ html: description });
    const type = project.projectType ?? null;
    return [
        {
            type: 'project',
            title: cleanText({ value: project.title }),
            data: {
                legacyId: project.id,
                slug: project.slug,
                projectType: type,
                description: text === '' ? null : text
            },
            mediaUrls: project.images.flatMap(({ s3Url, url }) => {
                const src = s3Url ?? url;
                return src ? [toAssetUrl({ src })] : [];
            }),
            issues: [
                ...(text === '' ? ['missing_description'] : []),
                ...(type === null ? ['missing_project_type'] : []),
                ...(project.images.length === 0 ? ['missing_images'] : []),
                ...(project.title.trim().length <= 3 ? ['suspicious_title'] : [])
            ]
        }
    ];
};

const parseNews = ({ html }: PageInput): Draft[] =>
    parse(html)
        .querySelectorAll('article.news-card')
        .map((card) => {
            const body = card.querySelector('p')?.text.trim() ?? '';
            return {
                type: 'news',
                title: body.split('\n')[0]?.slice(0, 120) ?? '',
                data: {
                    dateRaw: textOf(card.querySelector('span:not([class])')) || null,
                    text: body,
                    externalUrl: card.querySelector('a[href]')?.getAttribute('href') ?? null
                },
                // The CDN signs these URLs and they expire, so the signature is dropped.
                mediaUrls: imagesIn(card).map((url) => url.split('?')[0] ?? url),
                issues: ['social_network_post', 'expiring_media_url']
            } satisfies Draft;
        });

/** Branches come from the footer, which every institutional page repeats. */
const parseBranches = (root: HTMLElement): Draft[] =>
    root
        .querySelectorAll('p')
        .filter((p) => /^(Planta industrial|Showroom\b)/.test(textOf(p)))
        .map((heading) => {
            const [, address, phone] = (heading.parentNode?.querySelectorAll('p') ?? []).map(
                textOf
            );
            return {
                type: 'branch',
                title: textOf(heading),
                data: { address: address ?? null, phoneRaw: phone ?? null, openingHours: null },
                issues: [
                    'missing_opening_hours',
                    ...(/\d/.test(address ?? '') ? [] : ['incomplete_address'])
                ]
            } satisfies Draft;
        });

const parsePartners = (root: HTMLElement): Draft[] =>
    root.querySelectorAll('img[src^="/img/partners/"]').map((image) => ({
        type: 'partner',
        title: image.getAttribute('alt') ?? '',
        data: { name: null, website: null },
        mediaUrls: [toAssetUrl({ src: image.getAttribute('src') ?? '' })],
        issues: ['logo_without_name']
    }));

const parseFinishes = (root: HTMLElement): Draft[] =>
    root
        .querySelectorAll('img[src^="/img/textures/"]')
        .filter((image) => !image.getAttribute('src')?.includes('/zoom/'))
        .map((image) => {
            const card = image.closest('button') ?? image.parentNode?.parentNode ?? image;
            const heading = card.querySelector('h3');
            const details = card
                .querySelectorAll('p')
                .map(textOf)
                .filter((value) => value !== '');
            const series = card
                .querySelectorAll('span')
                .map(textOf)
                .find((v) => v.startsWith('Serie'));
            return {
                type: 'finish',
                title: textOf(heading ?? card.querySelector('span')),
                data: { series: series ?? null, details },
                mediaUrls: [toAssetUrl({ src: image.getAttribute('src') ?? '' })]
            };
        });

const CONTACT =
    /^(tel:|mailto:|https:\/\/(wa\.me|www\.(instagram|facebook|tiktok|youtube)\.com)\/)/;

const parseContacts = (root: HTMLElement): Draft[] => {
    const links = new Map<string, string>();
    for (const anchor of root.querySelectorAll('a[href]')) {
        const href = anchor.getAttribute('href') ?? '';
        if (CONTACT.test(href)) {
            links.set(href, textOf(anchor));
        }
    }
    return [...links].map(([href, label]) => ({
        type: 'contact',
        title: label || href,
        data: { href }
    }));
};

/** Static page: text blocks of the main area, without navigation. */
const parsePage = ({ url, html }: PageInput, root: HTMLElement): Draft[] => {
    const main = root.querySelector('main') ?? root.querySelector('body') ?? root;
    const blocks = main
        .querySelectorAll('h1,h2,h3,h4,p,li')
        .map(textOf)
        .filter((value) => value !== '');
    const kind = classifyUrl({ url });
    return [
        {
            type: kind === 'category' || kind === 'catalog' ? 'category' : 'page',
            title: parsePageMeta({ html }).title ?? url,
            data: {
                description:
                    root.querySelector('meta[name="description"]')?.getAttribute('content') ?? null,
                textBlocks: [...new Set(blocks)]
            },
            mediaUrls: imagesIn(main)
        }
    ];
};

const VIDEO =
    /https?:\/\/(?:(?:www\.)?(?:youtube\.com\/(?:watch|embed)|youtu\.be\/)[^"'\\\s<>&]*|[^"'\\\s<>]+\.(?:mp4|webm)(?![a-z]))/g;

/** Videos referenced anywhere in a page, including its payload. */
export const findVideoUrls = ({ html }: { readonly html: string }): string[] => [
    ...new Set([...html.matchAll(VIDEO)].map(([url]) => url))
];

/** Extracts every non-product record of a page. */
export const parseContentPage = (page: PageInput): ContentRecord[] => {
    const root = parse(page.html);
    const kind = classifyUrl({ url: page.url });
    const path = page.url.slice(ORIGIN.length);
    const drafts: Draft[] = kind === 'project' ? parseProject(page) : parsePage(page, root);
    if (kind === 'news') {
        drafts.push(...parseNews(page));
    }
    if (kind === 'home') {
        drafts.push(...parsePartners(root));
    }
    if (path === '/contacto-aluplast-entre-rios-argentina') {
        drafts.push(...parseBranches(root), ...parseContacts(root));
    }
    if (path === '/texturas-tipos-y-tratamientos' || path === '/aluplast-design/materiales') {
        drafts.push(...parseFinishes(root));
    }
    const sourceHash = sha256({ text: page.html });
    return drafts.map((draft) =>
        contentRecordSchema.parse({
            mediaUrls: [],
            issues: [],
            ...draft,
            sourceUrl: page.url,
            extractedAt: page.fetchedAt,
            sourceHash
        })
    );
};
