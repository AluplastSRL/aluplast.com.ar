import {
    type CategoryAdminResponse,
    type CategoryInsert,
    categoryAdminResponseSchema,
    categoryInsertSchema,
    categoryListResponseSchema,
    type FinishAdminResponse,
    type FinishInsert,
    finishAdminResponseSchema,
    finishInsertSchema,
    finishListResponseSchema,
    type LineAdminResponse,
    type LineInsert,
    lineAdminResponseSchema,
    lineInsertSchema,
    lineListResponseSchema,
    SITES
} from '@repo/schemas';
import { formResolver } from '../../lib/form-messages.ts';
import { createContentApi } from '../content/content.api.ts';
import type { ContentSection } from '../content/content-section.ts';

const permissions = { write: 'catalog:write', restore: 'catalog:restore' } as const;

const conflict =
    'Ya hay otra con esa dirección, quizás en la papelera. Escriba una dirección distinta.';

export const categorySection: ContentSection<CategoryAdminResponse, CategoryInsert> = {
    api: createContentApi({
        path: 'categories',
        item: categoryAdminResponseSchema,
        list: categoryListResponseSchema
    }),
    path: '/catalogo/categorias/',
    permissions,
    texts: {
        title: 'Categorías',
        description: 'Agrupan los productos de cada sitio, en dos niveles.',
        one: 'la categoría',
        create: 'Nueva categoría',
        hiding: 'Deja de verse en el sitio, junto con las categorías que tiene adentro.',
        conflict
    },
    copy: {
        toValues: ({ row, name, slug }) => ({
            ...categorySection.toValues(row),
            name,
            slug,
            isFeatured: false,
            seoTitle: null,
            seoDescription: null
        }),
        omits: 'Los filtros no se copian.'
    },
    resolver: formResolver({ schema: categoryInsertSchema }),
    toValues: (row) => ({
        site: row?.site ?? 'institutional',
        parentId: row?.parentId ?? null,
        name: row?.name ?? '',
        slug: row?.slug ?? '',
        description: row?.description ?? null,
        coverMediaId: row?.coverMediaId ?? null,
        isFeatured: row?.isFeatured ?? false,
        seoTitle: row?.seoTitle ?? null,
        seoDescription: row?.seoDescription ?? null
    }),
    fields: [
        'site',
        'parentId',
        'name',
        'slug',
        'description',
        'coverMediaId',
        'seoTitle',
        'seoDescription'
    ]
};

export const lineSection: ContentSection<LineAdminResponse, LineInsert> = {
    api: createContentApi({
        path: 'lines',
        item: lineAdminResponseSchema,
        list: lineListResponseSchema
    }),
    path: '/catalogo/lineas/',
    permissions,
    texts: {
        title: 'Líneas',
        description: 'Líneas de productos. Cada una indica en qué sitio se usa.',
        one: 'la línea',
        create: 'Nueva línea',
        hiding: 'Deja de verse en los sitios, junto con las variantes que la usan.',
        conflict
    },
    copy: {
        toValues: ({ row, name, slug }) => ({
            ...lineSection.toValues(row),
            name,
            slug
        })
    },
    resolver: formResolver({ schema: lineInsertSchema }),
    toValues: (row) => ({
        name: row?.name ?? '',
        slug: row?.slug ?? '',
        sites: row?.sites ?? [...SITES],
        tier: row?.tier ?? null,
        description: row?.description ?? null,
        coverMediaId: row?.coverMediaId ?? null
    }),
    fields: ['name', 'slug', 'sites', 'tier', 'description', 'coverMediaId']
};

export const finishSection: ContentSection<FinishAdminResponse, FinishInsert> = {
    api: createContentApi({
        path: 'finishes',
        item: finishAdminResponseSchema,
        list: finishListResponseSchema
    }),
    path: '/catalogo/colores/',
    permissions,
    texts: {
        title: 'Colores y telas',
        description: 'Colores de estructura y telas. Cada uno indica en qué sitio se usa.',
        one: 'la terminación',
        create: 'Nuevo color o tela',
        hiding: 'Deja de verse en los sitios, junto con las variantes que la usan.',
        conflict
    },
    copy: {
        toValues: ({ row, name, slug }) => ({
            ...finishSection.toValues(row),
            name,
            slug
        })
    },
    resolver: formResolver({ schema: finishInsertSchema }),
    toValues: (row) => ({
        kind: row?.kind ?? 'structure',
        name: row?.name ?? '',
        slug: row?.slug ?? '',
        sites: row?.sites ?? [...SITES],
        series: row?.series ?? null,
        details: row?.details ?? [],
        colorHex: row?.colorHex ?? null,
        swatchMediaId: row?.swatchMediaId ?? null
    }),
    fields: ['kind', 'name', 'slug', 'sites', 'series', 'colorHex', 'swatchMediaId']
};
