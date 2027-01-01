import {
    type MediaAdminResponse,
    type MediaKind,
    PRODUCT_MEDIA_ROLES,
    type ProductAdminResponse,
    type ProductMediaRole
} from '@repo/schemas';
import { useQuery } from '@tanstack/react-query';
import { Captions, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button, IconButton } from '../../components/ui/Button.tsx';
import { SelectField } from '../../components/ui/fields.tsx';
import { Actions, Card, Form, Row, SplitLayout, Stack } from '../../components/ui/layout.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { FilePicture } from '../../components/ui/media.tsx';
import { SortableList } from '../../components/ui/SortableList.tsx';
import { ExternalLink, Hint } from '../../components/ui/text.tsx';
import { MEDIA_ROLE_LABELS } from '../../lib/labels.ts';
import { finishSection, lineSection } from '../catalog/sections.ts';
import { DraftCard } from '../content/DraftActions.tsx';
import { isUndescribed } from '../media/media.api.ts';
import { DescriptionDialog, UploadDialog, YoutubeDialog } from '../media/media-dialogs.tsx';
import {
    lineName,
    type MediaChoice,
    readMedia,
    sortGroup,
    variantName,
    withExistingOwner
} from './product-parts.ts';
import { usePartDraft } from './use-part-draft.ts';

/** Files that each part of the page accepts. The API has the same rule. */
const ROLE_KINDS: Readonly<Record<ProductMediaRole, readonly MediaKind[]>> = {
    gallery: ['image', 'video'],
    render: ['image'],
    operation_video: ['video'],
    instructions: ['document', 'video'],
    datasheet: ['document']
};

const ROLE_HINTS: Readonly<Record<ProductMediaRole, string>> = {
    gallery: 'La primera imagen es la portada del producto.',
    render: 'Imágenes técnicas o ilustradas.',
    operation_video: 'Muestran cómo funciona.',
    instructions: 'De uso o de instalación.',
    datasheet: 'Documentos técnicos para descargar.'
};

const keyOf = ({ mediaId, role }: MediaChoice) => `${role}/${mediaId}`;

type Open =
    | { readonly kind: 'upload' | 'youtube'; readonly role: ProductMediaRole }
    | { readonly kind: 'owner' | 'description'; readonly item: MediaChoice };

/** Photos, videos and documents of the product, in order. */
export function MediaTab({
    product,
    isReadOnly,
    isPublic
}: {
    readonly product: ProductAdminResponse;
    readonly isReadOnly: boolean;
    readonly isPublic: boolean;
}) {
    const draft = usePartDraft<MediaChoice>({
        product,
        part: 'media',
        unsavedName: 'archivos',
        isReadOnly,
        read: readMedia,
        prune: withExistingOwner,
        saved: 'Se guardaron los archivos del producto.'
    });
    const owners = useOwners({ product });
    // Files added or described here, which the product does not have yet.
    const [recent, setRecent] = useState<ReadonlyMap<string, MediaAdminResponse>>(new Map());
    const [open, setOpen] = useState<Open | null>(null);
    const close = () => setOpen(null);
    const remember = (asset: MediaAdminResponse) =>
        setRecent((current) => new Map(current).set(asset.id, asset));
    const assetOf = ({ mediaId }: MediaChoice) =>
        recent.get(mediaId) ?? product.media.find((row) => row.mediaId === mediaId)?.asset;
    const add = (role: ProductMediaRole) => (asset: MediaAdminResponse) => {
        remember(asset);
        const item = { mediaId: asset.id, role, productLineId: null, variantId: null };
        // A video of YouTube is a single file, so it can be here already.
        draft.change((items) =>
            items.some((row) => keyOf(row) === keyOf(item)) ? items : [...items, item]
        );
    };
    const isLocked = isReadOnly || draft.isSaving;
    const described = open?.kind === 'description' ? assetOf(open.item) : undefined;
    return (
        <SplitLayout
            aside={
                <DraftCard
                    draft={draft}
                    isPublic={isPublic}
                    isReadOnly={isReadOnly}
                    hint="Lo que agregue, quite u ordene se guarda todo junto. Las descripciones se guardan en el momento."
                />
            }
        >
            {PRODUCT_MEDIA_ROLES.map((role) => {
                const items = draft.items.filter((item) => item.role === role);
                if (isReadOnly && items.length === 0) return null;
                return (
                    <Card key={role} title={MEDIA_ROLE_LABELS[role]}>
                        <Stack>
                            <Hint>{ROLE_HINTS[role]}</Hint>
                            {items.length > 0 && (
                                <SortableList
                                    label={MEDIA_ROLE_LABELS[role]}
                                    isDisabled={isLocked}
                                    onSort={(keys) =>
                                        draft.change((all) =>
                                            sortGroup({
                                                items: all,
                                                isInGroup: (item) => item.role === role,
                                                keyOf,
                                                keys
                                            })
                                        )
                                    }
                                    items={items.map((item) => {
                                        const asset = assetOf(item);
                                        const label =
                                            asset?.altText ?? asset?.originalName ?? 'Archivo';
                                        return {
                                            id: keyOf(item),
                                            label,
                                            picture: asset && (
                                                <FilePicture kind={asset.kind} url={asset.url} />
                                            ),
                                            detail: asset && (
                                                <>
                                                    {owners.nameOf(item)}.{' '}
                                                    {isUndescribed(asset) &&
                                                        'Falta la descripción. '}
                                                    <ExternalLink href={asset.url} isNewTab>
                                                        Ver
                                                    </ExternalLink>
                                                </>
                                            ),
                                            actions: isLocked ? undefined : (
                                                <>
                                                    <IconButton
                                                        label={`Describir ${label}`}
                                                        icon={Captions}
                                                        onClick={() =>
                                                            setOpen({ kind: 'description', item })
                                                        }
                                                    />
                                                    {owners.options.length > 0 && (
                                                        <IconButton
                                                            label={`A qué corresponde ${label}`}
                                                            icon={Pencil}
                                                            onClick={() =>
                                                                setOpen({ kind: 'owner', item })
                                                            }
                                                        />
                                                    )}
                                                    <IconButton
                                                        label={`Quitar ${label}`}
                                                        icon={Trash2}
                                                        onClick={() =>
                                                            draft.change((all) =>
                                                                all.filter(
                                                                    (row) =>
                                                                        keyOf(row) !== keyOf(item)
                                                                )
                                                            )
                                                        }
                                                    />
                                                </>
                                            )
                                        };
                                    })}
                                />
                            )}
                            {!isReadOnly && (
                                <Row>
                                    <Button
                                        variant="secondary"
                                        disabled={isLocked}
                                        onClick={() => setOpen({ kind: 'upload', role })}
                                    >
                                        {`Subir a ${MEDIA_ROLE_LABELS[role]}`}
                                    </Button>
                                    {ROLE_KINDS[role].includes('video') && (
                                        <Button
                                            variant="secondary"
                                            disabled={isLocked}
                                            onClick={() => setOpen({ kind: 'youtube', role })}
                                        >
                                            Agregar de YouTube
                                        </Button>
                                    )}
                                </Row>
                            )}
                        </Stack>
                    </Card>
                );
            })}
            {open?.kind === 'upload' && (
                <UploadDialog
                    title={`Subir a ${MEDIA_ROLE_LABELS[open.role]}`}
                    kinds={ROLE_KINDS[open.role]}
                    isMultiple
                    onClose={close}
                    onUploaded={add(open.role)}
                />
            )}
            {open?.kind === 'youtube' && <YoutubeDialog onClose={close} onAdded={add(open.role)} />}
            {described !== undefined && (
                <DescriptionDialog media={described} onSaved={remember} onClose={close} />
            )}
            {open?.kind === 'owner' && (
                <OwnerDialog
                    item={open.item}
                    options={owners.options}
                    onClose={close}
                    onChoose={(owner) => {
                        draft.change((all) =>
                            all.map((row) =>
                                keyOf(row) === keyOf(open.item) ? { ...row, ...owner } : row
                            )
                        );
                        close();
                    }}
                />
            )}
        </SplitLayout>
    );
}

type Owner = Pick<MediaChoice, 'productLineId' | 'variantId'>;

interface OwnerOption {
    readonly id: string;
    readonly label: string;
    readonly owner: Owner;
}

const ALL: Owner = { productLineId: null, variantId: null };

/** Lines and variants of the product that can have their own files. */
function useOwners({ product }: { readonly product: ProductAdminResponse }) {
    const lines = useQuery(lineSection.api.allQuery());
    const finishes = useQuery(finishSection.api.allQuery());
    const options: readonly OwnerOption[] = [
        ...product.lines.map(({ id, lineId }) => ({
            id,
            label: `Línea ${lineName({ lines: lines.data, lineId })}`,
            owner: { productLineId: id, variantId: null }
        })),
        ...product.variants.map((variant) => ({
            id: variant.id,
            label: `Variante ${variantName({ variant, product, lines: lines.data, finishes: finishes.data })}`,
            owner: { productLineId: null, variantId: variant.id }
        }))
    ];
    return {
        options,
        nameOf: ({ productLineId, variantId }: Owner): string =>
            options.find(({ id }) => id === (productLineId ?? variantId))?.label ??
            'Todo el producto'
    };
}

function OwnerDialog({
    item,
    options,
    onChoose,
    onClose
}: {
    readonly item: MediaChoice;
    readonly options: readonly OwnerOption[];
    readonly onChoose: (owner: Owner) => void;
    readonly onClose: () => void;
}) {
    const [chosen, setChosen] = useState(item.productLineId ?? item.variantId ?? '');
    return (
        <Modal title="A qué corresponde el archivo" onClose={onClose}>
            <Form onSubmit={() => onChoose(options.find(({ id }) => id === chosen)?.owner ?? ALL)}>
                <Stack>
                    <SelectField
                        label="Corresponde a"
                        value={chosen}
                        onChange={({ target }) => setChosen(target.value)}
                    >
                        <option value="">Todo el producto</option>
                        {options.map(({ id, label }) => (
                            <option key={id} value={id}>
                                {label}
                            </option>
                        ))}
                    </SelectField>
                    <Actions>
                        <Button type="submit">Aceptar</Button>
                    </Actions>
                </Stack>
            </Form>
        </Modal>
    );
}
