import {
    type BranchAdminResponse,
    type BranchInsert,
    branchAdminResponseSchema,
    branchInsertSchema,
    branchListResponseSchema,
    type FaqInsert,
    faqInsertSchema,
    faqSchema,
    mediaAdminResponseSchema,
    newsItemSchema,
    type PartnerInsert,
    type ProjectInsert,
    pageOf,
    partnerInsertSchema,
    partnerSchema,
    projectInsertSchema,
    projectSchema,
    type ReviewInsert,
    reviewInsertSchema,
    reviewSchema,
    type ServiceAdminResponse,
    type ServiceInsert,
    serviceAdminResponseSchema,
    serviceInsertSchema,
    serviceListResponseSchema
} from '@repo/schemas';
import { z } from 'zod';
import { formResolver } from '../../lib/form-messages.ts';
import { createContentApi } from '../content/content.api.ts';
import type { ContentSection } from '../content/content-section.ts';
import { type NewsValues, newsFormSchema, toNewsBody } from './news-form.ts';

const permissions = { write: 'content:write', restore: 'content:restore' } as const;

const conflict =
    'Ya hay otra con esa dirección, quizás en la papelera. Escriba una dirección distinta.';

/** For what has no address: only a file or a branch deleted meanwhile can clash. */
const changedConflict = 'Otro dato cambió mientras tanto. Actualice la página y revise.';

/** Only the detail has the files. The list does not send them. */
const gallery = { media: z.array(mediaAdminResponseSchema).optional() };

// The base identifies every row by its `name`, which some of them do not have.
const projectRow = projectSchema.extend(gallery).transform((row) => ({ ...row, name: row.title }));
const newsRow = newsItemSchema.extend(gallery).transform((row) => ({ ...row, name: row.title }));
const faqRow = faqSchema.transform((row) => ({ ...row, name: row.question }));
const reviewRow = reviewSchema.transform((row) => ({ ...row, name: row.authorName }));
const partnerRow = partnerSchema.transform((row) => ({
    ...row,
    company: row.name,
    name: row.name ?? 'Empresa sin nombre'
}));

export type ProjectRow = z.output<typeof projectRow>;
export type NewsRow = z.output<typeof newsRow>;
export type FaqRow = z.output<typeof faqRow>;
export type ReviewRow = z.output<typeof reviewRow>;
export type PartnerRow = z.output<typeof partnerRow>;

export const projectSection: ContentSection<ProjectRow, ProjectInsert> = {
    api: createContentApi({
        path: 'projects',
        item: projectRow,
        list: pageOf({ item: projectRow })
    }),
    path: '/contenido/obras/',
    permissions,
    texts: {
        title: 'Obras',
        description: 'Trabajos terminados que muestra cada sitio.',
        one: 'la obra',
        create: 'Nueva obra',
        later: 'Las fotos y los videos se agregan después de guardar.',
        hiding: 'Deja de verse en el sitio.',
        conflict
    },
    resolver: formResolver({ schema: projectInsertSchema }),
    toValues: (row) => ({
        site: row?.site ?? 'institutional',
        title: row?.title ?? '',
        slug: row?.slug ?? '',
        description: row?.description ?? null,
        location: row?.location ?? null,
        year: row?.year ?? null,
        isFeatured: row?.isFeatured ?? false,
        legacyUrl: row?.legacyUrl ?? null,
        seoTitle: row?.seoTitle ?? null,
        seoDescription: row?.seoDescription ?? null
    }),
    fields: [
        'site',
        'title',
        'slug',
        'description',
        'location',
        'year',
        'legacyUrl',
        'seoTitle',
        'seoDescription'
    ]
};

export const newsSection: ContentSection<NewsRow, NewsValues> = {
    api: createContentApi({ path: 'news', item: newsRow, list: pageOf({ item: newsRow }) }),
    path: '/contenido/novedades/',
    permissions,
    texts: {
        title: 'Novedades',
        description:
            'Artículos propios y publicaciones de las redes, de la más nueva a la más vieja.',
        one: 'la novedad',
        create: 'Nueva novedad',
        later: 'Las fotos y los videos se agregan después de guardar.',
        hiding: 'Deja de verse en el sitio.',
        conflict,
        nameHeader: 'Título'
    },
    resolver: formResolver({ schema: newsFormSchema }),
    toValues: (row) => ({
        kind: row?.kind ?? 'article',
        site: row?.site ?? 'institutional',
        title: row?.title ?? '',
        slug: row?.slug ?? '',
        summary: row?.summary ?? null,
        body: row?.body ?? null,
        category: row?.category ?? null,
        socialNetwork: row?.socialNetwork ?? 'instagram',
        externalUrl: row?.externalUrl ?? '',
        publishedAt: row?.publishedAt ?? null,
        seoTitle: row?.seoTitle ?? null,
        seoDescription: row?.seoDescription ?? null
    }),
    toBody: ({ values, row }) =>
        toNewsBody({ values, kind: row?.kind ?? values.kind ?? 'article' }),
    fields: [
        'site',
        'title',
        'slug',
        'summary',
        'body',
        'category',
        'socialNetwork',
        'externalUrl',
        'publishedAt',
        'seoTitle',
        'seoDescription'
    ]
};

export const serviceSection: ContentSection<ServiceAdminResponse, ServiceInsert> = {
    api: createContentApi({
        path: 'services',
        item: serviceAdminResponseSchema,
        list: serviceListResponseSchema
    }),
    path: '/contenido/servicios/',
    permissions,
    texts: {
        title: 'Servicios',
        description: 'Servicios que ofrece cada sitio.',
        one: 'el servicio',
        create: 'Nuevo servicio',
        hiding: 'Deja de verse en el sitio.',
        conflict: conflict.replace('otra', 'otro')
    },
    resolver: formResolver({ schema: serviceInsertSchema }),
    toValues: (row) => ({
        site: row?.site ?? 'institutional',
        name: row?.name ?? '',
        slug: row?.slug ?? '',
        summary: row?.summary ?? null,
        description: row?.description ?? null,
        coverMediaId: row?.coverMediaId ?? null,
        seoTitle: row?.seoTitle ?? null,
        seoDescription: row?.seoDescription ?? null
    }),
    fields: [
        'site',
        'name',
        'slug',
        'summary',
        'description',
        'coverMediaId',
        'seoTitle',
        'seoDescription'
    ]
};

export const branchSection: ContentSection<BranchAdminResponse, BranchInsert> = {
    api: createContentApi({
        path: 'branches',
        item: branchAdminResponseSchema,
        list: branchListResponseSchema
    }),
    path: '/contenido/sucursales/',
    permissions,
    texts: {
        title: 'Sucursales',
        description: 'Fábrica y salones, comunes a los dos sitios.',
        one: 'la sucursal',
        create: 'Nueva sucursal',
        hiding: 'Deja de verse en los sitios. Sus reseñas se siguen viendo, sin nombrarla.',
        conflict
    },
    resolver: formResolver({ schema: branchInsertSchema }),
    toValues: (row) => ({
        kind: row?.kind ?? 'showroom',
        name: row?.name ?? '',
        slug: row?.slug ?? '',
        description: row?.description ?? null,
        address: row?.address ?? null,
        locality: row?.locality ?? '',
        province: row?.province ?? '',
        phone: row?.phone ?? null,
        whatsapp: row?.whatsapp ?? null,
        email: row?.email ?? null,
        openingHours: row?.openingHours ?? null,
        latitude: row?.latitude ?? null,
        longitude: row?.longitude ?? null,
        mapsUrl: row?.mapsUrl ?? null,
        coverMediaId: row?.coverMediaId ?? null,
        seoTitle: row?.seoTitle ?? null,
        seoDescription: row?.seoDescription ?? null
    }),
    fields: [
        'kind',
        'name',
        'slug',
        'description',
        'address',
        'locality',
        'province',
        'phone',
        'whatsapp',
        'email',
        'openingHours',
        'latitude',
        'mapsUrl',
        'coverMediaId',
        'seoTitle',
        'seoDescription'
    ]
};

export const partnerSection: ContentSection<PartnerRow, PartnerInsert> = {
    api: createContentApi({
        path: 'partners',
        item: partnerRow,
        list: pageOf({ item: partnerRow })
    }),
    path: '/contenido/empresas/',
    permissions,
    texts: {
        title: 'Empresas',
        description: 'Empresas que confían en Aluplast, comunes a los dos sitios.',
        one: 'la empresa',
        create: 'Nueva empresa',
        hiding: 'Deja de verse en los sitios.',
        conflict: changedConflict
    },
    resolver: formResolver({ schema: partnerInsertSchema }),
    toValues: (row) => ({
        name: row?.company ?? null,
        logoMediaId: row?.logoMediaId ?? '',
        websiteUrl: row?.websiteUrl ?? null
    }),
    fields: ['name', 'logoMediaId', 'websiteUrl']
};

export const faqSection: ContentSection<FaqRow, FaqInsert> = {
    api: createContentApi({ path: 'faqs', item: faqRow, list: pageOf({ item: faqRow }) }),
    path: '/contenido/preguntas/',
    permissions,
    texts: {
        title: 'Preguntas frecuentes',
        description: 'Preguntas y respuestas de cada sitio.',
        one: 'la pregunta',
        create: 'Nueva pregunta',
        hiding: 'Deja de verse en el sitio.',
        conflict: changedConflict,
        nameHeader: 'Pregunta'
    },
    resolver: formResolver({ schema: faqInsertSchema }),
    toValues: (row) => ({
        site: row?.site ?? 'institutional',
        question: row?.question ?? '',
        answer: row?.answer ?? '',
        topic: row?.topic ?? null
    }),
    fields: ['site', 'question', 'answer', 'topic']
};

export const reviewSection: ContentSection<ReviewRow, ReviewInsert> = {
    api: createContentApi({ path: 'reviews', item: reviewRow, list: pageOf({ item: reviewRow }) }),
    path: '/contenido/resenas/',
    permissions,
    texts: {
        title: 'Reseñas',
        description: 'Opiniones de clientes, copiadas a mano, comunes a los dos sitios.',
        one: 'la reseña de',
        create: 'Nueva reseña',
        hiding: 'Deja de verse en los sitios.',
        conflict: changedConflict,
        nameHeader: 'Autor'
    },
    resolver: formResolver({ schema: reviewInsertSchema }),
    toValues: (row) => ({
        // Nobody should publish a review as one of Google only because it was the first option.
        source: row?.source ?? ('' as ReviewInsert['source']),
        authorName: row?.authorName ?? '',
        rating: row?.rating ?? Number.NaN,
        text: row?.text ?? null,
        reviewedAt: row?.reviewedAt ?? null,
        sourceUrl: row?.sourceUrl ?? null,
        branchId: row?.branchId ?? null
    }),
    fields: ['source', 'authorName', 'rating', 'text', 'reviewedAt', 'sourceUrl', 'branchId']
};
