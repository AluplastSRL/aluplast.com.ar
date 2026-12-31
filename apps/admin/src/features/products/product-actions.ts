import type { CurrentUserResponse } from '@repo/schemas';
import type { ContentAction } from '../content/content.api.ts';
import type { ActionTarget } from '../content/use-content-action.tsx';
import { PRODUCTS_KEY, productQuery, runProductAction } from './products.api.ts';

const target: ActionTarget = {
    api: { key: PRODUCTS_KEY, detailQuery: productQuery, run: runProductAction },
    texts: { one: 'el producto', hiding: 'Deja de verse en los dos sitios.' }
};

/**
 * What can be done with a whole product. Publishing is not here, because it is done in
 * each site.
 */
export const PRODUCT_ACTIONS = {
    target,
    available: ({
        row: { deletedAt },
        user: { permissions }
    }: {
        readonly row: { readonly deletedAt: string | null };
        readonly user: Pick<CurrentUserResponse, 'permissions'>;
    }): readonly ContentAction[] => {
        if (deletedAt !== null) {
            return permissions.includes('catalog:restore') ? ['restore', 'purge'] : [];
        }
        return permissions.includes('catalog:write') ? ['trash'] : [];
    }
} as const;
