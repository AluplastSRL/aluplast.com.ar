import { type CategoryAdminResponse, SITE_LABELS, SITES, type Site } from '@repo/schemas';
import type { OrderGroup } from '../content/OrderDialog.tsx';

type Category = Pick<CategoryAdminResponse, 'id' | 'site' | 'parentId' | 'name'>;

const toItem = ({ id, name }: Category) => ({ id, label: name });

/** Lists that are sorted apart: the first level of each site and the inside of each one. */
export function categoryGroups(rows: readonly Category[]): readonly OrderGroup[] {
    return SITES.flatMap((site) => {
        const first = rows.filter((row) => row.site === site && row.parentId === null);
        return [
            { id: site, label: `${SITE_LABELS[site]}: primer nivel`, items: first.map(toItem) },
            ...first.map(({ id, name }) => ({
                id,
                label: `${SITE_LABELS[site]}: dentro de ${name}`,
                items: rows.filter(({ parentId }) => parentId === id).map(toItem)
            }))
        ];
    });
}

/** Categories that can contain another one: first level, of its site and not itself. */
export function possibleParents<TRow extends Category>({
    rows,
    site,
    id
}: {
    readonly rows: readonly TRow[];
    readonly site: Site;
    readonly id: string | null;
}): readonly TRow[] {
    return rows.filter((row) => row.site === site && row.parentId === null && row.id !== id);
}
