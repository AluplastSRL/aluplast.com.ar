import {
    branchPublicListResponseSchema,
    branchPublicResponseSchema,
    faqPublicListResponseSchema,
    newsItemPublicListQuerySchema,
    newsItemPublicListResponseSchema,
    newsItemPublicResponseSchema,
    partnerPublicListResponseSchema,
    projectPublicListQuerySchema,
    projectPublicListResponseSchema,
    projectPublicResponseSchema,
    redirectsPublicResponseSchema,
    reviewPublicListResponseSchema,
    servicePublicListResponseSchema,
    siteContentsPublicResponseSchema,
    sitemapResponseSchema,
    siteParamsSchema,
    siteSlugParamsSchema
} from '@repo/schemas';
import type { AppServices } from '../../core/context.ts';
import { createRouter, publicRoute } from '../../core/router.ts';
import { listPages, listPublicRedirects } from '../redirects/redirects.service.ts';
import {
    getPublicBranch,
    getPublicNews,
    getPublicProject,
    listPublicBranches,
    listPublicFaqs,
    listPublicNews,
    listPublicPartners,
    listPublicProjects,
    listPublicReviews,
    listPublicServices
} from './public-content.ts';
import { getPublicSiteContents } from './site-contents.service.ts';

const tag = 'Sitio: contenido';
const params = siteParamsSchema;
const page = siteSlugParamsSchema;

/** Content of each site, only what is published. */
export function createPublicContentRoutes({ services }: { readonly services: AppServices }) {
    const { apiUrl } = services.config;
    const scope = { db: services.db, apiUrl };
    const router = createRouter();
    const get = { method: 'get', tag } as const;

    router.openapi(
        publicRoute({
            ...get,
            path: '/sites/{site}/projects',
            summary: 'Proyectos, por páginas',
            request: { params, query: projectPublicListQuerySchema },
            response: projectPublicListResponseSchema
        }),
        async (c) => {
            const query = c.req.valid('query');
            return c.json(
                await listPublicProjects({ ...scope, ...c.req.valid('param'), query }),
                200
            );
        }
    );
    router.openapi(
        publicRoute({
            ...get,
            path: '/sites/{site}/projects/{slug}',
            summary: 'Proyecto',
            request: { params: page },
            response: projectPublicResponseSchema
        }),
        async (c) => {
            const { site, slug } = c.req.valid('param');
            return c.json(await getPublicProject({ ...scope, site, target: { slug } }), 200);
        }
    );
    router.openapi(
        publicRoute({
            ...get,
            path: '/sites/{site}/news',
            summary: 'Novedades propias y de redes, por fecha',
            request: { params, query: newsItemPublicListQuerySchema },
            response: newsItemPublicListResponseSchema
        }),
        async (c) => {
            const query = c.req.valid('query');
            return c.json(await listPublicNews({ ...scope, ...c.req.valid('param'), query }), 200);
        }
    );
    router.openapi(
        publicRoute({
            ...get,
            path: '/sites/{site}/news/{slug}',
            summary: 'Noticia propia',
            request: { params: page },
            response: newsItemPublicResponseSchema
        }),
        async (c) => {
            const { site, slug } = c.req.valid('param');
            return c.json(await getPublicNews({ ...scope, site, target: { slug } }), 200);
        }
    );
    router.openapi(
        publicRoute({
            ...get,
            path: '/sites/{site}/services',
            summary: 'Servicios',
            request: { params },
            response: servicePublicListResponseSchema
        }),
        async (c) => {
            const { site } = c.req.valid('param');
            return c.json({ items: await listPublicServices({ ...scope, site }) }, 200);
        }
    );
    router.openapi(
        publicRoute({
            ...get,
            path: '/sites/{site}/branches',
            summary: 'Sucursales, comunes a los dos sitios',
            request: { params },
            response: branchPublicListResponseSchema
        }),
        async (c) => c.json({ items: await listPublicBranches(scope) }, 200)
    );
    router.openapi(
        publicRoute({
            ...get,
            path: '/sites/{site}/branches/{slug}',
            summary: 'Sucursal',
            request: { params: page },
            response: branchPublicResponseSchema
        }),
        async (c) => {
            const { slug } = c.req.valid('param');
            return c.json(await getPublicBranch({ ...scope, target: { slug } }), 200);
        }
    );
    router.openapi(
        publicRoute({
            ...get,
            path: '/sites/{site}/partners',
            summary: 'Empresas que confían, comunes a los dos sitios',
            request: { params },
            response: partnerPublicListResponseSchema
        }),
        async (c) => c.json({ items: await listPublicPartners(scope) }, 200)
    );
    router.openapi(
        publicRoute({
            ...get,
            path: '/sites/{site}/faqs',
            summary: 'Preguntas frecuentes',
            request: { params },
            response: faqPublicListResponseSchema
        }),
        async (c) => {
            const { site } = c.req.valid('param');
            return c.json({ items: await listPublicFaqs({ ...scope, site }) }, 200);
        }
    );
    router.openapi(
        publicRoute({
            ...get,
            path: '/sites/{site}/reviews',
            summary: 'Reseñas, comunes a los dos sitios',
            request: { params },
            response: reviewPublicListResponseSchema
        }),
        async (c) => c.json({ items: await listPublicReviews(scope) }, 200)
    );
    router.openapi(
        publicRoute({
            ...get,
            path: '/sites/{site}/contents',
            summary: 'Bloques fijos con sus archivos',
            request: { params },
            response: siteContentsPublicResponseSchema
        }),
        async (c) => c.json(await getPublicSiteContents({ ...scope, ...c.req.valid('param') }), 200)
    );
    router.openapi(
        publicRoute({
            ...get,
            path: '/sites/{site}/redirects',
            summary: 'Redirecciones permanentes que debe aplicar el sitio',
            request: { params },
            response: redirectsPublicResponseSchema
        }),
        async (c) => {
            const { site } = c.req.valid('param');
            return c.json({ items: await listPublicRedirects({ db: services.db, site }) }, 200);
        }
    );
    router.openapi(
        publicRoute({
            ...get,
            path: '/sites/{site}/sitemap',
            summary: 'Páginas publicadas',
            request: { params },
            response: sitemapResponseSchema
        }),
        async (c) => {
            const { site } = c.req.valid('param');
            return c.json({ items: await listPages({ db: services.db, site }) }, 200);
        }
    );
    return router;
}
