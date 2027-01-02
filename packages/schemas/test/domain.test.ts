import { describe, expect, it } from 'vitest';
import {
    errorResponseSchema,
    measureSchema,
    mediaUploadRequestSchema,
    nameSchema,
    newsItemInsertSchema,
    newsItemUpdateSchema,
    orderInsertSchema,
    PERMISSIONS,
    parseAttributeFilters,
    parseSiteContent,
    phoneSchema,
    productMediaReplaceSchema,
    productPublicListQuerySchema,
    productVariantInsertSchema,
    productVariantUpdateSchema,
    redirectInsertSchema,
    redirectUpdateSchema,
    roleHasPermission,
    siteContentMediaIds,
    slugSchema,
    webUrlSchema
} from '../src/index.ts';

const id = '7f1d3c1e-0c5a-4b0a-9c3b-1a2b3c4d5e6f';
const otherId = '0b0f7a52-3a4b-4c5d-8e6f-112233445566';

describe('common fields', () => {
    it.each(['mesa-ratona', 'linea-4000'])('accepts the slug %s', (slug) => {
        expect(slugSchema.safeParse(slug).success).toBe(true);
    });

    it.each(['Mesa', 'mesa.html', 'mesa--ratona', '-mesa', 'mesa/ratona', ''])(
        'rejects the slug "%s"',
        (slug) => {
            expect(slugSchema.safeParse(slug).success).toBe(false);
        }
    );

    it('rejects addresses with dangerous protocols', () => {
        expect(webUrlSchema.safeParse('javascript:alert(1)').success).toBe(false);
        expect(webUrlSchema.safeParse('https://example.com/a').success).toBe(true);
    });

    it('applies the default pagination and limits the page size', () => {
        expect(productPublicListQuerySchema.parse({})).toMatchObject({ page: 1, pageSize: 24 });
        expect(productPublicListQuerySchema.safeParse({ pageSize: '1000' }).success).toBe(false);
    });

    it('describes errors with a known code', () => {
        const body = { error: { code: 'conflict', message: 'Slug already used' } };

        expect(errorResponseSchema.parse(body)).toEqual(body);
    });
});

describe('single-line and phone fields', () => {
    it('rejects line breaks that could inject email headers', () => {
        expect(nameSchema.safeParse('Ana\r\nBcc: x@example.com').success).toBe(false);
        expect(nameSchema.safeParse('Línea 2000 - Avalón').success).toBe(true);
    });

    it.each(['+54 9 03446 48-0213', '3446 63-5566', '(03446) 480213'])('accepts %s', (phone) => {
        expect(phoneSchema.safeParse(phone).success).toBe(true);
    });

    it.each(['(\n\n\n\n\n)', '------', '12345', '3446 63-5566 int. 4'])('rejects %j', (phone) => {
        expect(phoneSchema.safeParse(phone).success).toBe(false);
    });
});

describe('attribute filters', () => {
    it('collects repeated values and ignores the other parameters', () => {
        const query = { 'attr.material': ['pvc', 'aluminio'], page: ['2'] };

        expect(parseAttributeFilters({ query }).data).toEqual({ material: ['pvc', 'aluminio'] });
    });

    it('rejects invalid keys and values', () => {
        expect(parseAttributeFilters({ query: { 'attr.': ['a'] } }).success).toBe(false);
        expect(parseAttributeFilters({ query: { 'attr.a': ["' or 1=1"] } }).success).toBe(false);
    });
});

describe('measures', () => {
    it('keeps a value that could not be interpreted as text', () => {
        const measure = { kind: 'text', label: 'Base', text: '1000 (Fijo 400 / Móvil 600)' };

        expect(measureSchema.parse(measure)).toEqual(measure);
    });

    it('rejects an inverted range', () => {
        const range = { kind: 'range', label: 'Ancho', min: 1600, max: 1000, unit: 'mm' };

        expect(measureSchema.safeParse(range).success).toBe(false);
    });
});

describe('variants', () => {
    const variant = { availability: 'available', finishIds: [id] };

    it('accepts a variant without price', () => {
        expect(productVariantInsertSchema.safeParse(variant).success).toBe(true);
    });

    it.each([
        { priceAmount: 1000 },
        { currency: 'ARS' },
        { priceAmount: 10.5, currency: 'ARS' },
        { priceAmount: -1, currency: 'ARS' }
    ])('rejects the ambiguous or invalid price %o', (price) => {
        expect(productVariantInsertSchema.safeParse({ ...variant, ...price }).success).toBe(false);
    });

    it('requires both price fields to change or remove the price', () => {
        expect(productVariantUpdateSchema.safeParse({ priceAmount: 1000 }).success).toBe(false);
        expect(productVariantUpdateSchema.safeParse({ priceAmount: null }).success).toBe(false);
        expect(
            productVariantUpdateSchema.safeParse({ priceAmount: null, currency: null }).success
        ).toBe(true);
        expect(productVariantUpdateSchema.safeParse({ name: 'Negro' }).success).toBe(true);
    });

    it('rejects the same file twice for the same use', () => {
        const media = [
            { mediaId: id, role: 'gallery' },
            { mediaId: id, role: 'gallery' }
        ];

        expect(productMediaReplaceSchema.safeParse({ media }).success).toBe(false);
    });

    it('rejects a file that belongs to a line and to a variant', () => {
        const media = [{ mediaId: id, role: 'render', productLineId: id, variantId: otherId }];

        expect(productMediaReplaceSchema.safeParse({ media }).success).toBe(false);
    });
});

describe('media uploads', () => {
    const upload = {
        kind: 'image',
        originalName: 'a.webp',
        mimeType: 'image/webp',
        byteSize: 1000,
        altText: 'Frente de una casa'
    };

    it('accepts an allowed image', () => {
        expect(mediaUploadRequestSchema.safeParse(upload).success).toBe(true);
    });

    it.each([
        { mimeType: 'image/svg+xml' },
        { mimeType: 'text/html' },
        { byteSize: 16 * 1024 ** 2 },
        { altText: undefined },
        { altText: null },
        { altText: ' ' }
    ])('rejects %o', (change) => {
        expect(mediaUploadRequestSchema.safeParse({ ...upload, ...change }).success).toBe(false);
    });
});

describe('news', () => {
    const article = {
        kind: 'article',
        site: 'institutional',
        title: 'Nueva planta',
        slug: 'nueva-planta',
        body: 'Texto'
    };
    const post = {
        kind: 'social_post',
        site: 'institutional',
        title: 'Publicación',
        slug: 'publicacion',
        socialNetwork: 'facebook',
        externalUrl: 'https://www.facebook.com/reel/1/'
    };

    it('accepts both kinds with their own fields', () => {
        expect(newsItemInsertSchema.safeParse(article).success).toBe(true);
        expect(newsItemInsertSchema.safeParse(post).success).toBe(true);
    });

    it('rejects fields of the other kind', () => {
        expect(newsItemInsertSchema.safeParse({ ...post, body: 'a' }).success).toBe(false);
        expect(newsItemInsertSchema.safeParse({ ...article, externalUrl: null }).success).toBe(
            false
        );
        const canUpdate = (value: object) => newsItemUpdateSchema.safeParse(value).success;
        expect(canUpdate({ kind: 'article', title: 'x' })).toBe(true);
        expect(canUpdate({ kind: 'article' })).toBe(false);
        // What comes from a network is never edited.
        expect(canUpdate({ kind: 'social_post', title: 'x' })).toBe(false);
    });
});

describe('redirects', () => {
    const redirect = { site: 'design', fromPath: '/a.html', toPath: '/catalogo/a/' };

    it('accepts a legacy path towards a path with trailing slash', () => {
        expect(redirectInsertSchema.safeParse(redirect).success).toBe(true);
    });

    it.each([
        { toPath: '/catalogo/a' },
        { toPath: '/catalogo/a.html/' },
        { toPath: '//evil.example/' },
        { toPath: 'https://evil.example/' },
        { toPath: '/\\evil.example/' },
        { fromPath: '/catalogo/a/' }
    ])('rejects %o', (change) => {
        expect(redirectInsertSchema.safeParse({ ...redirect, ...change }).success).toBe(false);
    });
});

describe('redirect changes', () => {
    it('rejects a loop when both paths are sent', () => {
        expect(redirectUpdateSchema.safeParse({ fromPath: '/a/', toPath: '/a/' }).success).toBe(
            false
        );
        expect(redirectUpdateSchema.safeParse({ note: 'x' }).success).toBe(true);
    });
});

describe('site contents', () => {
    it('validates each block with the shape of its key', () => {
        const figures = [{ value: '1970', label: 'Desde' }];

        expect(
            parseSiteContent({ key: 'track_record', data: { title: null, figures } }).success
        ).toBe(true);
        expect(parseSiteContent({ key: 'hero', data: { title: null, figures } }).success).toBe(
            false
        );
    });

    it('finds the media used by a block', () => {
        const data = { title: 'x', imageMediaId: id, videoMediaId: null };

        expect(siteContentMediaIds({ data })).toEqual([id]);
    });
});

describe('orders', () => {
    const order = {
        site: 'design',
        idempotencyKey: id,
        customer: {
            name: 'Persona de prueba',
            email: 'persona@example.com',
            phone: '3446 00-0000',
            locality: 'Urdinarrain',
            type: 'individual'
        },
        items: [{ productId: id, quantity: 2 }]
    };

    it('accepts a minimal order', () => {
        expect(orderInsertSchema.safeParse(order).success).toBe(true);
    });

    it.each([
        [{ productId: id, quantity: 1, unitPriceAmount: 1 }],
        [{ productId: id, quantity: 0 }],
        [{ productId: id, quantity: 1.5 }],
        []
    ])('rejects prices sent by the browser and invalid quantities (%#)', (...items) => {
        expect(orderInsertSchema.safeParse({ ...order, items }).success).toBe(false);
    });
});

describe('permissions', () => {
    it('gives everything to admin', () => {
        for (const permission of PERMISSIONS) {
            expect(roleHasPermission({ role: 'admin', permission })).toBe(true);
        }
    });

    it('keeps inquiries for who follows orders', () => {
        expect(roleHasPermission({ role: 'user', permission: 'inquiries:read' })).toBe(false);
        expect(roleHasPermission({ role: 'comercial', permission: 'inquiries:write' })).toBe(true);
    });

    it('keeps orders away from user, and content and prices away from comercial', () => {
        expect(roleHasPermission({ role: 'user', permission: 'orders:read' })).toBe(false);
        expect(roleHasPermission({ role: 'comercial', permission: 'content:read' })).toBe(false);
        expect(roleHasPermission({ role: 'comercial', permission: 'catalog:write' })).toBe(false);
        expect(roleHasPermission({ role: 'comercial', permission: 'orders:write' })).toBe(true);
    });

    it.each(['catalog:restore', 'content:restore', 'users:manage', 'audit:read'] as const)(
        'reserves %s for admin',
        (permission) => {
            expect(roleHasPermission({ role: 'user', permission })).toBe(false);
            expect(roleHasPermission({ role: 'comercial', permission })).toBe(false);
        }
    );
});
