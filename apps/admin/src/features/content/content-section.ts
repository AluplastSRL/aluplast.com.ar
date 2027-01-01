import type { CurrentUserResponse, Permission } from '@repo/schemas';
import { Archive, Eye, type LucideIcon, RotateCcw, Trash2 } from 'lucide-react';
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

/** What the list and the page of one kind of content need. */
export interface ContentKind<TRow extends ContentRow> {
    readonly api: ContentApi<TRow>;
    readonly path: SectionPath;
    readonly permissions: { readonly write: Permission; readonly restore: Permission };
    readonly texts: {
        readonly title: string;
        readonly description: string;
        /** One of them with its article: `la categoría`. */
        readonly one: string;
        /** Button that starts a new one. Without it, the panel only shows what arrives. */
        readonly create?: string;
        /** Said instead of an empty list. */
        readonly empty?: string;
        /** What happens in the site when it stops being visible. */
        readonly hiding: string;
        /** Title of the column that identifies each row. `Nombre` if it is not set. */
        readonly nameHeader?: string;
    };
    /** Rows that come from another place are only shown. Without it, all of them are edited. */
    readonly canEdit?: (row: TRow) => boolean;
    /** How a row is copied. Without it, that is not offered. */
    readonly copy?: {
        /** Data of the new row. `name` and `slug` are already the ones of the copy. */
        readonly toValues: (input: {
            readonly row: TRow;
            readonly name: string;
            readonly slug: string;
        }) => object;
        /** What is saved apart and has to be loaded again, as a sentence. */
        readonly omits?: string;
        /** Longest name, if it is not the usual one. */
        readonly nameLength?: number;
    };
}

/** Everything that changes between one kind of content that is edited and another. */
export interface ContentSection<TRow extends ContentRow, TValues extends FieldValues>
    extends ContentKind<TRow> {
    readonly texts: ContentKind<TRow>['texts'] & {
        readonly create: string;
        /** What can only be added once it was saved. */
        readonly later?: string;
        readonly conflict: string;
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

export const ACTION_ICONS: Readonly<Record<ContentAction, LucideIcon>> = {
    publish: Eye,
    archive: Archive,
    trash: Trash2,
    restore: RotateCcw,
    purge: Trash2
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

/** Whether the panel changes the data of a row, or only shows it. */
export const isEditable = <TRow extends ContentRow>({
    section: { texts, canEdit },
    row
}: {
    readonly section: Pick<ContentKind<TRow>, 'texts' | 'canEdit'>;
    readonly row: TRow;
}): boolean => texts.create !== undefined && (canEdit?.(row) ?? true);
