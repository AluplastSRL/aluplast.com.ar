import {
    EMAIL_KINDS,
    EMAIL_STATUSES,
    type EmailOutboxResponse,
    type EmailStatus,
    emailKindSchema,
    emailStatusSchema
} from '@repo/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RotateCw } from 'lucide-react';
import { Badge, type Tone } from '../../components/ui/Badge.tsx';
import { IconButton } from '../../components/ui/Button.tsx';
import { SelectField } from '../../components/ui/fields.tsx';
import { ListPanel } from '../../components/ui/ListPanel.tsx';
import { FilterBar, Stack } from '../../components/ui/layout.tsx';
import { ErrorMessage, useNotify } from '../../components/ui/messages.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { Unbroken } from '../../components/ui/text.tsx';
import { formatDateTime } from '../../lib/dates.ts';
import { EMAIL_KIND_LABELS, EMAIL_STATUS_LABELS } from '../../lib/labels.ts';
import { EMAILS_KEY, type EmailFilters, emailsQuery, retryEmail } from './emails.api.ts';

const TONES: Readonly<Record<EmailStatus, Tone>> = {
    pending: 'warning',
    sent: 'success',
    failed: 'danger'
};

/** When it was sent, or when it will be tried. */
function describeSending({ status, sentAt, attempts, nextAttemptAt }: EmailOutboxResponse): string {
    if (sentAt !== null) return `Enviado: ${formatDateTime({ value: sentAt })}`;
    if (status === 'failed') return 'No se vuelve a intentar solo';
    if (attempts === 0) return 'En espera del primer intento';
    return `Próximo intento: ${formatDateTime({ value: nextAttemptAt })}`;
}

/** Emails that the system sends, with their result. */
export function EmailsPage({
    filters,
    onFilter
}: {
    readonly filters: EmailFilters;
    /** Receives only what changed. The list goes back to its first page. */
    readonly onFilter: (changes: EmailFilters) => void;
}) {
    const emails = useQuery(emailsQuery({ filters }));
    const queryClient = useQueryClient();
    const notify = useNotify();
    const retry = useMutation({
        mutationFn: retryEmail,
        onSuccess: ({ recipient }) => notify(`El correo a ${recipient} se va a enviar de nuevo.`),
        onSettled: () => void queryClient.invalidateQueries({ queryKey: EMAILS_KEY })
    });
    return (
        <>
            <PageHeader
                title="Correos"
                description="Correos que envía el sistema. Si uno falla se intenta seis veces, y después se puede reintentar a mano."
            />
            <Stack>
                <ErrorMessage
                    error={retry.error}
                    overrides={{ conflict: 'Ese correo ya no figura como fallido.' }}
                />
                <FilterBar>
                    <SelectField
                        label="Estado"
                        value={filters.estado ?? ''}
                        onChange={({ target }) =>
                            onFilter({ estado: emailStatusSchema.safeParse(target.value).data })
                        }
                    >
                        <option value="">Todos</option>
                        {EMAIL_STATUSES.map((status) => (
                            <option key={status} value={status}>
                                {EMAIL_STATUS_LABELS[status]}
                            </option>
                        ))}
                    </SelectField>
                    <SelectField
                        label="Tipo"
                        value={filters.tipo ?? ''}
                        onChange={({ target }) =>
                            onFilter({ tipo: emailKindSchema.safeParse(target.value).data })
                        }
                    >
                        <option value="">Todos</option>
                        {EMAIL_KINDS.map((kind) => (
                            <option key={kind} value={kind}>
                                {EMAIL_KIND_LABELS[kind]}
                            </option>
                        ))}
                    </SelectField>
                </FilterBar>
                <ListPanel
                    caption="Correos"
                    query={emails}
                    emptyText="No hay correos que coincidan con los filtros."
                    onPage={(page) => onFilter({ page })}
                    columns={[
                        {
                            header: 'Destinatario',
                            kind: 'title',
                            cell: ({ recipient }) => <Unbroken>{recipient}</Unbroken>
                        },
                        { header: 'Tipo', cell: ({ kind }) => EMAIL_KIND_LABELS[kind] },
                        {
                            header: 'Creado',
                            cell: ({ createdAt }) => formatDateTime({ value: createdAt })
                        },
                        {
                            header: 'Estado',
                            cell: ({ status }) => (
                                <Badge tone={TONES[status]}>{EMAIL_STATUS_LABELS[status]}</Badge>
                            )
                        },
                        { header: 'Intentos', kind: 'number', cell: ({ attempts }) => attempts },
                        { header: 'Envío', cell: describeSending },
                        {
                            header: 'Acciones',
                            kind: 'actions',
                            cell: ({ id, status, recipient }) =>
                                status === 'failed' && (
                                    <IconButton
                                        label={`Reintentar el correo a ${recipient}`}
                                        icon={RotateCw}
                                        disabled={retry.isPending}
                                        onClick={() => retry.mutate({ id })}
                                    />
                                )
                        }
                    ]}
                />
            </Stack>
        </>
    );
}
