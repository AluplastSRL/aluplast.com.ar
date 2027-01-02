import { type AuditEntity, type AuditEventResponse, siteContentKeySchema } from '@repo/schemas';
import { Button } from '../../components/ui/Button.tsx';
import { DetailList } from '../../components/ui/details.tsx';
import { Actions, Stack } from '../../components/ui/layout.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { LineList } from '../../components/ui/ShortList.tsx';
import { Hint, Quote, SubTitle, TextLink } from '../../components/ui/text.tsx';
import { formatDateTime } from '../../lib/dates.ts';
import {
    AUDIT_ACTION_LABELS,
    type DescribedChange,
    describeChanges,
    describeSubject
} from './audit-texts.ts';

/** Page of the items that have one of their own. */
const PAGES = {
    product: '/catalogo/productos/$id/',
    product_publication: '/catalogo/productos/$id/',
    category: '/catalogo/categorias/$id/',
    line: '/catalogo/lineas/$id/',
    finish: '/catalogo/colores/$id/',
    attribute: '/catalogo/atributos/$id/',
    project: '/contenido/obras/$id/',
    news_item: '/contenido/novedades/$id/',
    service: '/contenido/servicios/$id/',
    branch: '/contenido/sucursales/$id/',
    partner: '/contenido/empresas/$id/',
    faq: '/contenido/preguntas/$id/',
    review: '/contenido/resenas/$id/',
    order: '/pedidos/$id/',
    inquiry: '/consultas/$id/'
} as const satisfies Partial<Record<AuditEntity, string>>;

const hasPage = (entity: AuditEntity): entity is keyof typeof PAGES => entity in PAGES;

/** What one event changed. */
export function EventDialog({
    event,
    onHistory,
    onClose
}: {
    readonly event: AuditEventResponse;
    readonly onHistory: (entityId: string) => void;
    readonly onClose: () => void;
}) {
    const { action, actor, createdAt, entityId } = event;
    const changes = describeChanges(event);
    return (
        <Modal title={describeSubject(event)} onClose={onClose}>
            <Stack>
                <DetailList
                    items={[
                        { label: 'Acción', value: AUDIT_ACTION_LABELS[action] },
                        { label: 'Quién', value: actor?.name ?? 'El sistema' },
                        { label: 'Fecha', value: formatDateTime({ value: createdAt }) }
                    ]}
                />
                {changes.length === 0 ? (
                    <Hint>Esta acción no guarda más detalles.</Hint>
                ) : (
                    <LineList
                        items={changes.map((change) => ({
                            id: change.label,
                            content: <Change change={change} />
                        }))}
                    />
                )}
                <SubjectLink event={event} />
                <Actions>
                    {entityId !== null && (
                        <Button variant="secondary" onClick={() => onHistory(entityId)}>
                            Ver todo su historial
                        </Button>
                    )}
                    <Button onClick={onClose}>Listo</Button>
                </Actions>
            </Stack>
        </Modal>
    );
}

function Change({ change: { label, note, from, to } }: { readonly change: DescribedChange }) {
    return (
        <>
            <SubTitle>{label}</SubTitle>
            {note === undefined ? (
                <DetailList
                    items={[
                        { label: 'Antes', value: <Quote>{from}</Quote> },
                        { label: 'Después', value: <Quote>{to}</Quote> }
                    ]}
                />
            ) : (
                <Hint>{note}</Hint>
            )}
        </>
    );
}

function SubjectLink({
    event: { entity, subject }
}: {
    readonly event: Pick<AuditEventResponse, 'entity' | 'subject'>;
}) {
    if (subject === null || subject.id === null) return null;
    if (hasPage(entity)) {
        return (
            <TextLink to={PAGES[entity]} params={{ id: subject.id }}>
                Abrir
            </TextLink>
        );
    }
    const bloque = siteContentKeySchema.safeParse(subject.name).data;
    if (entity === 'site_content' && subject.site !== null && bloque !== undefined) {
        return (
            <TextLink to="/sitios/$sitio/$bloque/" params={{ sitio: subject.site, bloque }}>
                Abrir
            </TextLink>
        );
    }
    if (entity === 'redirect' && subject.name !== null) {
        return (
            <TextLink
                to="/redirecciones/"
                // The search accepts up to 100 characters.
                search={{ q: subject.name.slice(0, 100), sitio: subject.site ?? undefined }}
            >
                Abrir
            </TextLink>
        );
    }
    return null;
}
