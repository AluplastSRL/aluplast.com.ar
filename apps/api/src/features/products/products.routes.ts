import type { z } from '@hono/zod-openapi';
import {
    productAdminListQuerySchema,
    productAdminListResponseSchema,
    productAdminResponseSchema,
    productAttributesReplaceSchema,
    productFinishesReplaceSchema,
    productIdParamsSchema,
    productInsertSchema,
    productLineInsertSchema,
    productLineUpdateSchema,
    productMediaReplaceSchema,
    productModelInsertSchema,
    productModelUpdateSchema,
    productPartParamsSchema,
    productPublicationInsertSchema,
    productPublicationParamsSchema,
    productPublicationUpdateSchema,
    productRelationsReplaceSchema,
    productUpdateSchema,
    productVariantInsertSchema,
    productVariantUpdateSchema,
    reorderSchema
} from '@repo/schemas';
import { doneSchema } from '../../core/content-routes.ts';
import type { AppServices } from '../../core/context.ts';
import { registerEdit } from '../../core/edit-routes.ts';
import { adminRoute, createRouter, jsonBody } from '../../core/router.ts';
import {
    replaceAttributes,
    replaceFinishes,
    replaceMedia,
    replaceRelations
} from './product-lists.service.ts';
import {
    addModel,
    addProductLine,
    addVariant,
    removeModel,
    removeProductLine,
    removeVariant,
    reorderPart,
    updateModel,
    updateProductLine,
    updateVariant
} from './product-parts.service.ts';
import {
    changeProductTrash,
    createProduct,
    getProduct,
    listProducts,
    type ProductChange,
    updateProduct
} from './products.service.ts';
import {
    addPublication,
    removePublication,
    setPublicationStatus,
    updatePublication
} from './publications.service.ts';

const tag = 'Productos';
const base = '/admin/products/{id}';

/** Panel routes of the products. Every change answers with the complete product. */
export function createProductRoutes({ services }: { readonly services: AppServices }) {
    const { db } = services;
    const { apiUrl } = services.config;
    const router = createRouter();

    router.openapi(
        adminRoute({
            method: 'get',
            path: '/admin/products',
            tag,
            permission: 'catalog:read',
            summary: 'Listado. Con `deleted=true`, la papelera',
            request: { query: productAdminListQuerySchema },
            response: productAdminListResponseSchema
        }),
        async (c) => c.json(await listProducts({ db, apiUrl, query: c.req.valid('query') }), 200)
    );
    router.openapi(
        adminRoute({
            method: 'post',
            path: '/admin/products',
            tag,
            permission: 'catalog:write',
            summary: 'Crear. No aparece en ningún sitio hasta agregarle una publicación',
            request: { body: jsonBody({ schema: productInsertSchema }) },
            response: productAdminResponseSchema
        }),
        async (c) => {
            const input = c.req.valid('json');
            const id = await createProduct({ db, actorId: c.get('actor').id, input });
            return c.json(await getProduct({ db, apiUrl, id }), 200);
        }
    );
    router.openapi(
        adminRoute({
            method: 'get',
            path: base,
            tag,
            permission: 'catalog:read',
            summary: 'Producto completo, también si está en la papelera',
            request: { params: productIdParamsSchema },
            response: productAdminResponseSchema
        }),
        async (c) => c.json(await getProduct({ db, apiUrl, id: c.req.valid('param').id }), 200)
    );

    /** Registers a change that answers with the complete product. */
    const edit = <
        TParams extends z.ZodObject<{ id: z.ZodType<string> }>,
        TBody extends z.ZodType = z.ZodUndefined
    >({
        path,
        apply,
        permission = 'catalog:write',
        ...route
    }: {
        readonly method: 'post' | 'patch' | 'put' | 'delete';
        readonly path: string;
        readonly summary: string;
        readonly permission?: 'catalog:write' | 'catalog:restore';
        readonly params: TParams;
        readonly body?: TBody;
        readonly apply: (
            change: ProductChange & z.output<TParams>,
            body: z.output<TBody>
        ) => Promise<void>;
    }): void =>
        registerEdit({
            ...route,
            router,
            tag,
            permission,
            path: `${base}${path}`,
            response: productAdminResponseSchema,
            run: async ({ actorId, params, body }) => {
                const { id } = params as { id: string };
                await apply({ ...params, id, db, actorId }, body);
                return getProduct({ db, apiUrl, id });
            }
        });

    const params = productIdParamsSchema;
    edit({
        method: 'patch',
        path: '',
        summary: 'Editar los datos comunes a los dos sitios',
        params,
        body: productUpdateSchema,
        apply: (change, input) => updateProduct({ ...change, input })
    });
    edit({
        method: 'delete',
        path: '',
        summary: 'Enviar a la papelera: deja de verse en los dos sitios',
        params,
        apply: (change) => changeProductTrash({ ...change, action: 'delete' })
    });
    edit({
        method: 'post',
        path: '/restore',
        summary: 'Sacar de la papelera. Sus publicaciones quedan como borrador',
        permission: 'catalog:restore',
        params,
        apply: (change) => changeProductTrash({ ...change, action: 'restore' })
    });
    router.openapi(
        adminRoute({
            method: 'post',
            path: `${base}/purge`,
            tag,
            permission: 'catalog:restore',
            summary: 'Borrar definitivamente. Solo desde la papelera',
            request: { params },
            response: doneSchema
        }),
        async (c) => {
            const { id } = c.req.valid('param');
            await changeProductTrash({ db, actorId: c.get('actor').id, id, action: 'purge' });
            return c.json({ done: true as const }, 200);
        }
    );

    const publication = productPublicationParamsSchema;
    edit({
        method: 'post',
        path: '/publications',
        summary: 'Agregar a un sitio, como borrador',
        params,
        body: productPublicationInsertSchema,
        apply: (change, input) => addPublication({ ...change, input })
    });
    edit({
        method: 'patch',
        path: '/publications/{site}',
        summary: 'Editar en un sitio. Si cambia la URL publicada, se crea su redirección',
        params: publication,
        body: productPublicationUpdateSchema,
        apply: (change, input) => updatePublication({ ...change, input })
    });
    edit({
        method: 'delete',
        path: '/publications/{site}',
        summary: 'Quitar de un sitio. Antes hay que archivarlo',
        params: publication,
        apply: removePublication
    });
    edit({
        method: 'post',
        path: '/publications/{site}/publish',
        summary: 'Publicar en un sitio',
        params: publication,
        apply: (change) => setPublicationStatus({ ...change, status: 'published' })
    });
    edit({
        method: 'post',
        path: '/publications/{site}/archive',
        summary: 'Archivar en un sitio',
        params: publication,
        apply: (change) => setPublicationStatus({ ...change, status: 'archived' })
    });

    for (const [part, summary] of [
        ['lines', 'Ordenar las líneas. Recibe todas'],
        ['models', 'Ordenar los modelos. Recibe todos'],
        ['variants', 'Ordenar las variantes. Recibe todas']
    ] as const) {
        edit({
            method: 'post',
            path: `/${part}/reorder`,
            summary,
            params,
            body: reorderSchema,
            apply: (change, { ids }) => reorderPart({ ...change, part, ids })
        });
    }

    const part = productPartParamsSchema;
    edit({
        method: 'post',
        path: '/lines',
        summary: 'Agregar una línea',
        params,
        body: productLineInsertSchema,
        apply: (change, input) => addProductLine({ ...change, input })
    });
    edit({
        method: 'patch',
        path: '/lines/{partId}',
        summary: 'Editar una línea del producto',
        params: part,
        body: productLineUpdateSchema,
        apply: (change, input) => updateProductLine({ ...change, input })
    });
    edit({
        method: 'delete',
        path: '/lines/{partId}',
        summary: 'Quitar una línea con sus fotos y colores. Se rechaza si tiene variantes',
        params: part,
        apply: removeProductLine
    });
    edit({
        method: 'post',
        path: '/models',
        summary: 'Agregar un modelo',
        params,
        body: productModelInsertSchema,
        apply: (change, input) => addModel({ ...change, input })
    });
    edit({
        method: 'patch',
        path: '/models/{partId}',
        summary: 'Editar un modelo',
        params: part,
        body: productModelUpdateSchema,
        apply: (change, input) => updateModel({ ...change, input })
    });
    edit({
        method: 'delete',
        path: '/models/{partId}',
        summary: 'Quitar un modelo',
        params: part,
        apply: removeModel
    });
    edit({
        method: 'post',
        path: '/variants',
        summary: 'Agregar una variante',
        params,
        body: productVariantInsertSchema,
        apply: (change, input) => addVariant({ ...change, input })
    });
    edit({
        method: 'patch',
        path: '/variants/{partId}',
        summary: 'Editar una variante o su precio',
        params: part,
        body: productVariantUpdateSchema,
        apply: (change, input) => updateVariant({ ...change, input })
    });
    edit({
        method: 'delete',
        path: '/variants/{partId}',
        summary: 'Quitar una variante',
        params: part,
        apply: removeVariant
    });
    edit({
        method: 'put',
        path: '/finishes',
        summary: 'Reemplazar las terminaciones ofrecidas',
        params,
        body: productFinishesReplaceSchema,
        apply: (change, input) => replaceFinishes({ ...change, input })
    });
    edit({
        method: 'put',
        path: '/attributes',
        summary: 'Reemplazar los atributos',
        params,
        body: productAttributesReplaceSchema,
        apply: (change, input) => replaceAttributes({ ...change, input })
    });
    edit({
        method: 'put',
        path: '/media',
        summary: 'Reemplazar los archivos, en orden',
        params,
        body: productMediaReplaceSchema,
        apply: (change, input) => replaceMedia({ ...change, input })
    });
    edit({
        method: 'put',
        path: '/relations',
        summary: 'Reemplazar los productos relacionados, en orden',
        params,
        body: productRelationsReplaceSchema,
        apply: (change, input) => replaceRelations({ ...change, input })
    });
    return router;
}
