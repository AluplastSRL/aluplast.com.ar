import type { CurrentUserResponse, Permission } from '@repo/schemas';
import type { DefaultValues, FieldValues, Path, Resolver } from 'react-hook-form';
import type { ContentAction, ContentApi, ContentRow } from './content.api.ts';

/** Pages of a section. Every section has the same three. */
export type SectionPath =
    | '/catalogo/categorias/'
    | '/catalogo/lineas/'
    | '/catalogo/colores/'
    | '/contenido/obras/'
    | '/contenido/novedades/'
    | '/contenido/servicios/'
    | '/contenido/sucursales/'
    | '/contenido/empresas/'
    | '/contenido/preguntas/'
    | '/contenido/resenas/';

/** Everything that changes between one kind of content and another. */
export interface ContentSection<TRow extends ContentRow, TValues extends FieldValues> {
    readonly api: ContentApi<TRow>;
    readonly path: SectionPath;
    readonly permissions: { readonly write: Permission; readonly restore: Permission };
    readonly texts: {
        readonly title: string;
        readonly description: string;
        /** One of them with its article: `la categoría`. */
        readonly one: string;
        readonly create: string;
        /** What can only be added once it was saved. */
        readonly later?: string;
        /** What happens in the site when it stops being visible. */
        readonly hiding: string;
        readonly conflict: string;
        /** Title of the column that identifies each row. `Nombre` if it is not set. */
        readonly nameHeader?: string;
    };
    readonly resolver: Resolver<TValues>;
    /** Values of the form for one row, or for a new one. */
    readonly toValues: (row: TRow | null) => DefaultValues<TValues> & TValues;
    readonly fields: readonly Path<TValues>[];
    /** What is sent, when it is not the same as the values. `row` is `null` for a new one. */
    readonly toBody?: (input: {
        readonly values: Partial<TValues>;
        readonly row: TRow | null;
    }) => object;
}

export const ACTION_LABELS: Readonly<Record<ContentAction, string>> = {
    publish: 'Publicar',
    archive: 'Archivar',
    trash: 'Eliminar',
    restore: 'Restaurar',
    purge: 'Borrar definitivamente'
};

export const DANGEROUS_ACTIONS: ReadonlySet<ContentAction> = new Set(['trash', 'purge']);

/** What one user can do with a row, besides editing it. The API checks it again. */
export function contentActions({
    row,
    user,
    permissions: { write, restore }
}: {
    readonly row: ContentRow;
    readonly user: CurrentUserResponse;
    readonly permissions: { readonly write: Permission; readonly restore: Permission };
}): readonly ContentAction[] {
    if (row.deletedAt !== null) {
        return user.permissions.includes(restore) ? ['restore', 'purge'] : [];
    }
    if (!user.permissions.includes(write)) return [];
    return [row.status === 'published' ? 'archive' : 'publish', 'trash'];
}
