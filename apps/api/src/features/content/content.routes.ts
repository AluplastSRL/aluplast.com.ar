import type { Database } from '@repo/db';
import {
    branchAdminResponseSchema,
    branchInsertSchema,
    branchListQuerySchema,
    branchListResponseSchema,
    branchUpdateSchema,
    faqAdminResponseSchema,
    faqInsertSchema,
    faqListQuerySchema,
    faqListResponseSchema,
    faqUpdateSchema,
    galleryReplaceSchema,
    idParamsSchema,
    newsItemAdminDetailSchema,
    newsItemAdminResponseSchema,
    newsItemInsertSchema,
    newsItemListQuerySchema,
    newsItemListResponseSchema,
    newsItemUpdateSchema,
    partnerAdminResponseSchema,
    partnerInsertSchema,
    partnerListQuerySchema,
    partnerListResponseSchema,
    partnerUpdateSchema,
    projectAdminDetailSchema,
    projectAdminResponseSchema,
    projectInsertSchema,
    projectListQuerySchema,
    projectListResponseSchema,
    projectUpdateSchema,
    reviewAdminResponseSchema,
    reviewInsertSchema,
    reviewListQuerySchema,
    reviewListResponseSchema,
    reviewUpdateSchema,
    serviceAdminResponseSchema,
    serviceInsertSchema,
    serviceListQuerySchema,
    serviceListResponseSchema,
    serviceUpdateSchema,
    siteContentAdminResponseSchema,
    siteContentListResponseSchema,
    siteContentParamsSchema,
    siteContentReplaceSchema,
    siteParamsSchema
} from '@repo/schemas';
import { CONTENT_PERMISSIONS, registerContentRoutes } from '../../core/content-routes.ts';
import type { AppServices } from '../../core/context.ts';
import { registerEdit } from '../../core/edit-routes.ts';
import { adminRoute, createRouter } from '../../core/router.ts';
import { toAdminMedia } from '../media/media.service.ts';
import {
    branchService,
    faqService,
    newsService,
    partnerService,
    projectService,
    reviewService,
    serviceService
} from './content-services.ts';
import { type GalleryOwner, loadGalleries, replaceGallery } from './galleries.ts';
import { listSiteContents, replaceSiteContent } from './site-contents.service.ts';

/** Panel routes of projects, news, services, branches, partners, questions and reviews. */
export function createContentRoutes({ services }: { readonly services: AppServices }) {
    const { db } = services;
    const { apiUrl } = services.config;
    const router = createRouter();
    const common = { router, services, permissions: CONTENT_PERMISSIONS, hasOrder: true };

    /** Adds the ordered gallery to the detail. */
    const withGallery =
        (owner: GalleryOwner) =>
        async <TRow extends { readonly id: string }>(row: TRow) => {
            const galleries = await loadGalleries({ db, owner, ids: [row.id] });
            const media = galleries.get(row.id) ?? [];
            return { ...row, media: media.map((item) => toAdminMedia({ apiUrl, media: item })) };
        };

    registerContentRoutes({
        ...common,
        path: 'projects',
        tag: 'Proyectos',
        service: projectService,
        present: withGallery('project'),
        schemas: {
            insert: projectInsertSchema,
            update: projectUpdateSchema,
            query: projectListQuerySchema,
            item: projectAdminResponseSchema,
            detail: projectAdminDetailSchema,
            list: projectListResponseSchema
        }
    });
    registerContentRoutes({
        ...common,
        path: 'news',
        tag: 'Novedades',
        service: newsService,
        present: withGallery('news_item'),
        // News are ordered by date.
        hasOrder: false,
        schemas: {
            insert: newsItemInsertSchema,
            update: newsItemUpdateSchema,
            query: newsItemListQuerySchema,
            item: newsItemAdminResponseSchema,
            detail: newsItemAdminDetailSchema,
            list: newsItemListResponseSchema
        }
    });
    registerContentRoutes({
        ...common,
        path: 'services',
        tag: 'Servicios',
        service: serviceService,
        schemas: {
            insert: serviceInsertSchema,
            update: serviceUpdateSchema,
            query: serviceListQuerySchema,
            item: serviceAdminResponseSchema,
            list: serviceListResponseSchema
        }
    });
    registerContentRoutes({
        ...common,
        path: 'branches',
        tag: 'Sucursales',
        service: branchService,
        schemas: {
            insert: branchInsertSchema,
            update: branchUpdateSchema,
            query: branchListQuerySchema,
            item: branchAdminResponseSchema,
            list: branchListResponseSchema
        }
    });
    registerContentRoutes({
        ...common,
        path: 'partners',
        tag: 'Empresas que confían',
        service: partnerService,
        schemas: {
            insert: partnerInsertSchema,
            update: partnerUpdateSchema,
            query: partnerListQuerySchema,
            item: partnerAdminResponseSchema,
            list: partnerListResponseSchema
        }
    });
    registerContentRoutes({
        ...common,
        path: 'faqs',
        tag: 'Preguntas frecuentes',
        service: faqService,
        schemas: {
            insert: faqInsertSchema,
            update: faqUpdateSchema,
            query: faqListQuerySchema,
            item: faqAdminResponseSchema,
            list: faqListResponseSchema
        }
    });
    registerContentRoutes({
        ...common,
        path: 'reviews',
        tag: 'Reseñas',
        service: reviewService,
        schemas: {
            insert: reviewInsertSchema,
            update: reviewUpdateSchema,
            query: reviewListQuerySchema,
            item: reviewAdminResponseSchema,
            list: reviewListResponseSchema
        }
    });

    const galleries = [
        {
            path: 'projects',
            tag: 'Proyectos',
            owner: 'project',
            response: projectAdminDetailSchema,
            get: (id: string, scope: Database) => projectService.get({ db: scope, id })
        },
        {
            path: 'news',
            tag: 'Novedades',
            owner: 'news_item',
            response: newsItemAdminDetailSchema,
            get: (id: string, scope: Database) => newsService.get({ db: scope, id })
        }
    ] as const;
    for (const { path, tag, owner, response, get } of galleries) {
        registerEdit({
            router,
            method: 'put',
            path: `/admin/${path}/{id}/media`,
            tag,
            permission: 'content:write',
            summary: 'Reemplazar la galería, en orden. El primer archivo es la portada',
            params: idParamsSchema,
            body: galleryReplaceSchema,
            response,
            run: async ({ actorId, params: { id }, body: { mediaIds } }) => {
                await replaceGallery({ db, actorId, owner, id, mediaIds });
                return withGallery(owner)(await get(id, db));
            }
        });
    }

    const tag = 'Bloques fijos';
    router.openapi(
        adminRoute({
            method: 'get',
            path: '/admin/sites/{site}/contents',
            tag,
            permission: 'content:read',
            summary: 'Bloques cargados de un sitio',
            request: { params: siteParamsSchema },
            response: siteContentListResponseSchema
        }),
        async (c) => c.json({ items: await listSiteContents({ db, ...c.req.valid('param') }) }, 200)
    );
    registerEdit({
        router,
        method: 'put',
        path: '/admin/sites/{site}/contents/{key}',
        tag,
        permission: 'content:write',
        summary: 'Crear o reemplazar un bloque. El cambio es inmediato',
        params: siteContentParamsSchema,
        body: siteContentReplaceSchema,
        response: siteContentAdminResponseSchema,
        run: ({ actorId, params, body }) => replaceSiteContent({ db, actorId, ...params, ...body })
    });
    return router;
}
