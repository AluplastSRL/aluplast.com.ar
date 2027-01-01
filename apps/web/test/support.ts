import type { CategoryPublicResponse, MediaPublic } from '@repo/schemas';

/** Category for the tests, with only what each one cares about. */
export const category = (values: Partial<CategoryPublicResponse>): CategoryPublicResponse => ({
    id: 'id',
    parentId: null,
    name: 'Categoría de ejemplo',
    slug: 'categoria-ejemplo',
    description: null,
    cover: null,
    isFeatured: false,
    productCount: 1,
    seoTitle: null,
    seoDescription: null,
    ...values
});

/** File without size or description. */
export const file = (kind: MediaPublic['kind']): MediaPublic => ({
    id: kind,
    kind,
    provider: 'local',
    url: 'http://localhost/file',
    width: null,
    height: null,
    altText: null
});
