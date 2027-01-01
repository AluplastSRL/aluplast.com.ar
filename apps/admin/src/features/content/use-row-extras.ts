import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useNotify } from '../../components/ui/messages.tsx';
import { ApiRequestError, describeError } from '../../lib/api-error.ts';
import { toSlug } from '../../lib/slug.ts';
import type { ContentRow } from './content.api.ts';
import type { ContentKind } from './content-section.ts';

/** Longest name that most of the content admits. */
const NAME_LENGTH = 200;
/** Longest part of an address that a copy keeps, so what tells it apart always fits. */
const SLUG_LENGTH = 105;
const ATTEMPTS = 9;

/** Name and address of the copy of something. The first one has no number. */
export function copyTexts({
    name,
    number,
    nameLength = NAME_LENGTH
}: {
    readonly name: string;
    readonly number: number;
    readonly nameLength?: number;
}): { readonly name: string; readonly slug: string } {
    const mark = number === 1 ? 'copia' : `copia ${number}`;
    const end = ` (${mark})`;
    const start = toSlug({ text: name }).slice(0, SLUG_LENGTH);
    return {
        name: `${name.slice(0, nameLength - end.length).trim()}${end}`,
        slug: toSlug({ text: `${start} ${mark}` })
    };
}

/** Copies a row as a draft and shows or hides it in the home page of its site. */
export function useRowExtras<TRow extends ContentRow>({
    section: { api, path, texts, copy }
}: {
    readonly section: ContentKind<TRow>;
}) {
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const notify = useNotify();
    const refresh = () => void queryClient.invalidateQueries({ queryKey: api.key });
    const onError = (error: Error) => notify(describeError({ error }));

    const { nameLength, omits = '' } = copy ?? {};
    const duplicate = useMutation({
        mutationFn: async (row: TRow): Promise<TRow> => {
            for (let number = 1; ; number += 1) {
                try {
                    const texts = copyTexts({ name: row.name, number, nameLength });
                    return await api.create({ values: copy?.toValues({ row, ...texts }) ?? {} });
                } catch (error) {
                    // Another copy has that address already.
                    const isTaken = error instanceof ApiRequestError && error.code === 'conflict';
                    if (!isTaken || number === ATTEMPTS) throw error;
                }
            }
        },
        onSuccess: ({ id }) => {
            notify(`Se creó una copia, sin publicar. ${omits}`.trim());
            void navigate({ to: `${path}$id/`, params: { id } });
        },
        onError,
        onSettled: refresh
    });
    const feature = useMutation({
        mutationFn: ({ row, isFeatured }: { readonly row: TRow; readonly isFeatured: boolean }) =>
            api.update({ id: row.id, values: { isFeatured } }),
        onSuccess: ({ name }, { isFeatured }) =>
            notify(
                isFeatured
                    ? `Se destacó ${texts.one} «${name}» en la portada.`
                    : `Se quitó ${texts.one} «${name}» de la portada.`
            ),
        onError,
        onSettled: refresh
    });
    return { copy: duplicate.mutate, feature: feature.mutate };
}
