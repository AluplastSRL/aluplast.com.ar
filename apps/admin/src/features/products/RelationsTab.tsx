import {
    PRODUCT_RELATION_KINDS,
    type ProductAdminResponse,
    type ProductRelationKind
} from '@repo/schemas';
import { useQuery } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button, IconButton } from '../../components/ui/Button.tsx';
import { TextField } from '../../components/ui/fields.tsx';
import { Card, Row, SplitLayout, Stack } from '../../components/ui/layout.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { ErrorMessage } from '../../components/ui/messages.tsx';
import { SortableList } from '../../components/ui/SortableList.tsx';
import { Hint } from '../../components/ui/text.tsx';
import { RELATION_KIND_LABELS } from '../../lib/labels.ts';
import { toSlug } from '../../lib/slug.ts';
import { DraftCard } from '../content/DraftActions.tsx';
import { type RelationChoice, readRelations, sortGroup } from './product-parts.ts';
import { allProductsQuery } from './products.api.ts';
import { usePartDraft } from './use-part-draft.ts';

const MAX_RELATIONS = 60;
const MAX_MATCHES = 8;

/** Other products that the page suggests, in order. */
export function RelationsTab({
    product,
    isReadOnly,
    isPublic
}: {
    readonly product: ProductAdminResponse;
    readonly isReadOnly: boolean;
    readonly isPublic: boolean;
}) {
    const all = useQuery(allProductsQuery);
    const draft = usePartDraft<RelationChoice>({
        product,
        part: 'relations',
        unsavedName: 'relacionados',
        isReadOnly,
        read: readRelations,
        saved: 'Se guardaron los productos relacionados.'
    });
    const [adding, setAdding] = useState<ProductRelationKind | null>(null);
    const isLocked = isReadOnly || draft.isSaving;
    const nameOf = (id: string): string =>
        all.data?.find((row) => row.id === id)?.name ??
        (all.isPending ? 'Cargando…' : 'Producto en la papelera');
    return (
        <SplitLayout
            aside={
                <DraftCard
                    draft={draft}
                    isPublic={isPublic}
                    isReadOnly={isReadOnly}
                    hint="En cada sitio se muestran solo los relacionados que están publicados en él."
                />
            }
        >
            <ErrorMessage error={all.error} />
            {PRODUCT_RELATION_KINDS.map((kind) => {
                const items = draft.items.filter((item) => item.kind === kind);
                return (
                    <Card
                        key={kind}
                        title={RELATION_KIND_LABELS[kind]}
                        action={
                            !isReadOnly && (
                                <Button
                                    variant="secondary"
                                    disabled={isLocked || draft.items.length >= MAX_RELATIONS}
                                    onClick={() => setAdding(kind)}
                                >
                                    {`Agregar a ${RELATION_KIND_LABELS[kind]}`}
                                </Button>
                            )
                        }
                    >
                        {items.length === 0 ? (
                            <Hint>No hay productos.</Hint>
                        ) : (
                            <SortableList
                                label={RELATION_KIND_LABELS[kind]}
                                isDisabled={isLocked}
                                onSort={(keys) =>
                                    draft.change((relations) =>
                                        sortGroup({
                                            items: relations,
                                            isInGroup: (item) => item.kind === kind,
                                            keyOf: (item) => item.relatedProductId,
                                            keys
                                        })
                                    )
                                }
                                items={items.map(({ relatedProductId: id }) => ({
                                    id,
                                    label: nameOf(id),
                                    actions: isLocked ? undefined : (
                                        <IconButton
                                            label={`Quitar ${nameOf(id)}`}
                                            icon={Trash2}
                                            onClick={() =>
                                                draft.change((relations) =>
                                                    relations.filter(
                                                        (item) =>
                                                            item.kind !== kind ||
                                                            item.relatedProductId !== id
                                                    )
                                                )
                                            }
                                        />
                                    )
                                }))}
                            />
                        )}
                    </Card>
                );
            })}
            {adding !== null && (
                <PickProductDialog
                    title={`Agregar a ${RELATION_KIND_LABELS[adding]}`}
                    excluded={[
                        product.id,
                        ...draft.items
                            .filter(({ kind }) => kind === adding)
                            .map(({ relatedProductId }) => relatedProductId)
                    ]}
                    onClose={() => setAdding(null)}
                    onPick={(relatedProductId) => {
                        draft.change((items) => [...items, { relatedProductId, kind: adding }]);
                        setAdding(null);
                    }}
                />
            )}
        </SplitLayout>
    );
}

/** Finds one product by its name, without minding accents. */
function PickProductDialog({
    title,
    excluded,
    onPick,
    onClose
}: {
    readonly title: string;
    readonly excluded: readonly string[];
    readonly onPick: (id: string) => void;
    readonly onClose: () => void;
}) {
    const { data, error, isPending } = useQuery(allProductsQuery);
    const [text, setText] = useState('');
    const wanted = toSlug({ text });
    const matches = (data ?? []).filter(
        ({ id, name }) => !excluded.includes(id) && toSlug({ text: name }).includes(wanted)
    );
    return (
        <Modal title={title} onClose={onClose}>
            <Stack>
                <TextField
                    label="Buscar un producto"
                    autoComplete="off"
                    value={text}
                    onChange={({ target }) => setText(target.value)}
                />
                <ErrorMessage error={error} />
                {isPending && <Hint>Cargando…</Hint>}
                {data !== undefined && matches.length === 0 && (
                    <Hint>No hay productos para agregar con ese nombre.</Hint>
                )}
                <Row>
                    {matches.slice(0, MAX_MATCHES).map(({ id, name }) => (
                        <Button key={id} variant="secondary" onClick={() => onPick(id)}>
                            {name}
                        </Button>
                    ))}
                </Row>
                {matches.length > MAX_MATCHES && (
                    <Hint>{`Hay ${matches.length - MAX_MATCHES} más. Escriba parte del nombre.`}</Hint>
                )}
            </Stack>
        </Modal>
    );
}
