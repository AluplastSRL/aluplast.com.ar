import {
    branchPublicResponseSchema,
    newsItemPublicResponseSchema,
    type Permission,
    type PreviewEntity,
    previewInsertSchema,
    previewResponseSchema,
    previewTokenParamsSchema,
    productPublicResponseSchema,
    projectPublicResponseSchema,
    roleHasPermission,
    type Site,
    servicePublicResponseSchema
} from '@repo/schemas';
import { z } from 'zod';
import type { AppServices } from '../../core/context.ts';
import { ApiError, notFound } from '../../core/errors.ts';
import { adminRoute, createRouter, jsonBody, publicRoute } from '../../core/router.ts';
import { createSignedToken, readSignedToken } from '../../core/signed-token.ts';
import {
    getPublicBranch,
    getPublicNews,
    getPublicProject,
    getPublicService
} from '../content/public-content.ts';
import { getPublicProduct } from '../products/public-product.ts';

const PREVIEW_MINUTES = 30;

/** Same shape as the published page of each entity. */
const previewPageSchema = z.union([
    productPublicResponseSchema,
    projectPublicResponseSchema,
    newsItemPublicResponseSchema,
    servicePublicResponseSchema,
    branchPublicResponseSchema
]);

type Loader = (input: {
    readonly services: AppServices;
    readonly site: Site;
    readonly id: string;
}) => Promise<z.output<typeof previewPageSchema>>;

/** How to show each entity before it is published, with the permission it needs. */
const PREVIEWS: Readonly<
    Record<PreviewEntity, { readonly permission: Permission; readonly load: Loader }>
> = {
    product: {
        permission: 'catalog:read',
        load: ({ services: { db, config }, site, id }) =>
            getPublicProduct({ db, apiUrl: config.apiUrl, site, previewId: id })
    },
    project: {
        permission: 'content:read',
        load: ({ services: { db, config }, site, id }) =>
            getPublicProject({ db, apiUrl: config.apiUrl, site, target: { previewId: id } })
    },
    news: {
        permission: 'content:read',
        load: async ({ services: { db, config }, site, id }) => {
            const target = { previewId: id };
            const item = await getPublicNews({ db, apiUrl: config.apiUrl, site, target });
            // A social network post has no page of its own.
            if (item.slug === null) throw notFound();
            return item;
        }
    },
    service: {
        permission: 'content:read',
        load: ({ services: { db, config }, site, id }) =>
            getPublicService({ db, apiUrl: config.apiUrl, site, target: { previewId: id } })
    },
    branch: {
        permission: 'content:read',
        load: ({ services: { db, config }, id }) =>
            getPublicBranch({ db, apiUrl: config.apiUrl, target: { previewId: id } })
    }
};

/** Short-lived links to see a draft with the design of its site. */
export function createPreviewRoutes({ services }: { readonly services: AppServices }) {
    const { authSecret: secret } = services.config;
    const router = createRouter();

    router.openapi(
        adminRoute({
            method: 'post',
            path: '/admin/previews',
            tag: 'Vista previa',
            // It depends on the entity, so it is checked below.
            permission: null,
            summary: 'Crear un enlace de vista previa',
            request: { body: jsonBody({ schema: previewInsertSchema }) },
            response: previewResponseSchema
        }),
        async (c) => {
            const { entity, site, id } = c.req.valid('json');
            const preview = PREVIEWS[entity];
            const { permission } = preview;
            if (!roleHasPermission({ role: c.get('actor').role, permission })) {
                throw new ApiError({ code: 'forbidden', message: 'Permission denied' });
            }
            await preview.load({ services, site, id });
            const expiresAt = new Date(Date.now() + PREVIEW_MINUTES * 60_000);
            const value = `${entity}/${site}/${id}`;
            const token = createSignedToken({ secret, purpose: 'preview', value, expiresAt });
            return c.json({ token, expiresAt: expiresAt.toISOString() }, 200);
        }
    );
    router.openapi(
        publicRoute({
            method: 'get',
            path: '/previews/{entity}/{token}',
            tag: 'Vista previa',
            summary: 'Leer un borrador con su enlace. No se guarda en caché ni se indexa',
            request: { params: previewTokenParamsSchema },
            response: previewPageSchema
        }),
        async (c) => {
            const { entity, token } = c.req.valid('param');
            const value = readSignedToken({ secret, purpose: 'preview', token });
            const [signedEntity, site, id] = value?.split('/') ?? [];
            const preview = PREVIEWS[entity];
            if (signedEntity !== entity || !site || !id) throw notFound();
            const data = await preview.load({ services, site: site as Site, id });
            c.header('Cache-Control', 'no-store');
            c.header('X-Robots-Tag', 'noindex');
            return c.json(data, 200);
        }
    );
    return router;
}
