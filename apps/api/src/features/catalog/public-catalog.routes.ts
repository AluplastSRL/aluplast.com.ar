import {
    categoryPublicListResponseSchema,
    finishPublicListResponseSchema,
    linePublicListResponseSchema,
    parseAttributeFilters,
    productPublicListQuerySchema,
    productPublicListResponseSchema,
    productPublicResponseSchema,
    siteParamsSchema,
    siteSlugParamsSchema
} from '@repo/schemas';
import type { AppServices } from '../../core/context.ts';
import { validationError } from '../../core/errors.ts';
import { createRouter, publicRoute } from '../../core/router.ts';
import { getPublicProduct } from '../products/public-product.ts';
import { searchProducts } from '../products/public-products.ts';
import { listPublicCategories, listPublicFinishes, listPublicLines } from './public-catalog.ts';

const tag = 'Sitio: catálogo';

/** Catalog of each site, only with published content. */
export function createPublicCatalogRoutes({ services }: { readonly services: AppServices }) {
    const { db } = services;
    const { apiUrl } = services.config;
    const router = createRouter();

    router.openapi(
        publicRoute({
            method: 'get',
            path: '/sites/{site}/categories',
            tag,
            summary: 'Categorías con su cantidad de productos',
            request: { params: siteParamsSchema },
            response: categoryPublicListResponseSchema
        }),
        async (c) => {
            const { site } = c.req.valid('param');
            return c.json({ items: await listPublicCategories({ db, apiUrl, site }) }, 200);
        }
    );
    router.openapi(
        publicRoute({
            method: 'get',
            path: '/sites/{site}/lines',
            tag,
            summary: 'Líneas usadas por productos publicados',
            request: { params: siteParamsSchema },
            response: linePublicListResponseSchema
        }),
        async (c) => {
            const { site } = c.req.valid('param');
            return c.json({ items: await listPublicLines({ db, apiUrl, site }) }, 200);
        }
    );
    router.openapi(
        publicRoute({
            method: 'get',
            path: '/sites/{site}/finishes',
            tag,
            summary: 'Terminaciones usadas por productos publicados',
            request: { params: siteParamsSchema },
            response: finishPublicListResponseSchema
        }),
        async (c) => {
            const { site } = c.req.valid('param');
            return c.json({ items: await listPublicFinishes({ db, apiUrl, site }) }, 200);
        }
    );
    router.openapi(
        publicRoute({
            method: 'get',
            path: '/sites/{site}/products',
            tag,
            summary: 'Buscar productos. Admite filtros `attr.<clave>=<valor>`, repetibles',
            request: { params: siteParamsSchema, query: productPublicListQuerySchema },
            response: productPublicListResponseSchema
        }),
        async (c) => {
            const { site } = c.req.valid('param');
            const filters = parseAttributeFilters({
                query: c.req.queries() as Record<string, string[]>
            });
            if (!filters.success) throw validationError({ issues: filters.error.issues });
            const query = c.req.valid('query');
            return c.json(
                await searchProducts({ db, apiUrl, site, query, filters: filters.data }),
                200
            );
        }
    );
    router.openapi(
        publicRoute({
            method: 'get',
            path: '/sites/{site}/products/{slug}',
            tag,
            summary: 'Ficha de producto',
            request: { params: siteSlugParamsSchema },
            response: productPublicResponseSchema
        }),
        async (c) => c.json(await getPublicProduct({ db, apiUrl, ...c.req.valid('param') }), 200)
    );
    return router;
}
