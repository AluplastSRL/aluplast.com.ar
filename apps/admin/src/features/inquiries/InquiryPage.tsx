import { type CurrentUserResponse, type InquiryAdminResponse, SITE_LABELS } from '@repo/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Button } from '../../components/ui/Button.tsx';
import { DetailList } from '../../components/ui/details.tsx';
import { Card, Row, SplitLayout, Stack } from '../../components/ui/layout.tsx';
import {
    ErrorMessage,
    ErrorState,
    LoadingState,
    useNotify
} from '../../components/ui/messages.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { ExternalLink, Quote, TextLink } from '../../components/ui/text.tsx';
import { formatDateTime } from '../../lib/dates.ts';
import { InquiryStatusBadge } from './InquiryStatusBadge.tsx';
import { changeInquiry, INQUIRIES_KEY, inquiryQuery } from './inquiries.api.ts';

const MISSING = 'No existe una consulta con esta dirección.';

/** One message of the contact form, with the ways to answer it. */
export function InquiryPage({
    id,
    user
}: {
    readonly id: string;
    readonly user: CurrentUserResponse;
}) {
    const { data: inquiry, error, isPending, refetch } = useQuery(inquiryQuery({ id }));
    const back = <TextLink to="/consultas/">Volver a las consultas</TextLink>;
    if (inquiry === undefined) {
        return (
            <>
                <PageHeader title="Consulta" back={back} />
                {isPending ? (
                    <LoadingState />
                ) : (
                    <ErrorState
                        error={error}
                        overrides={{ not_found: MISSING, validation_failed: MISSING }}
                        onRetry={() => void refetch()}
                    />
                )}
            </>
        );
    }
    return (
        <InquiryView
            inquiry={inquiry}
            back={back}
            canChange={user.permissions.includes('inquiries:write')}
        />
    );
}

function InquiryView({
    inquiry,
    back,
    canChange
}: {
    readonly inquiry: InquiryAdminResponse;
    readonly back: ReactNode;
    readonly canChange: boolean;
}) {
    const queryClient = useQueryClient();
    const notify = useNotify();
    const isNew = inquiry.status === 'new';
    const change = useMutation({
        mutationFn: changeInquiry,
        onSuccess: (changed) => {
            queryClient.setQueryData(inquiryQuery({ id: changed.id }).queryKey, changed);
            notify(
                changed.status === 'new'
                    ? 'La consulta volvió a quedar como nueva.'
                    : 'La consulta quedó como respondida.'
            );
        },
        onSettled: () => void queryClient.invalidateQueries({ queryKey: INQUIRIES_KEY })
    });
    return (
        <>
            <PageHeader
                title={`Consulta de ${inquiry.name}`}
                back={back}
                description={
                    <Row>
                        <InquiryStatusBadge status={inquiry.status} />
                        <span>
                            {SITE_LABELS[inquiry.site]},{' '}
                            {formatDateTime({ value: inquiry.createdAt })}
                        </span>
                    </Row>
                }
                action={
                    canChange && (
                        <Button
                            variant={isNew ? undefined : 'secondary'}
                            isBusy={change.isPending}
                            onClick={() =>
                                change.mutate({
                                    id: inquiry.id,
                                    step: isNew ? 'answer' : 'reopen'
                                })
                            }
                        >
                            {isNew ? 'Marcar como respondida' : 'Volver a marcar como nueva'}
                        </Button>
                    )
                }
            />
            <Stack>
                <ErrorMessage
                    error={change.error}
                    overrides={{
                        conflict: 'Otra persona cambió esta consulta. Ya puede ver cómo quedó.'
                    }}
                />
                <SplitLayout aside={<Person inquiry={inquiry} />}>
                    <Card title="Mensaje">
                        <Quote>{inquiry.message}</Quote>
                    </Card>
                </SplitLayout>
            </Stack>
        </>
    );
}

function Person({ inquiry }: { readonly inquiry: InquiryAdminResponse }) {
    const { name, email, phone, answeredBy, answeredAt } = inquiry;
    return (
        <Card title="Quién escribió">
            <DetailList
                items={[
                    { label: 'Nombre', value: name },
                    {
                        label: 'Correo',
                        value: <ExternalLink href={`mailto:${email}`}>{email}</ExternalLink>
                    },
                    {
                        label: 'Teléfono',
                        value: phone && (
                            <ExternalLink href={`tel:${phone.replaceAll(/[^\d+]/g, '')}`}>
                                {phone}
                            </ExternalLink>
                        )
                    },
                    { label: 'Respondida por', value: answeredBy?.name ?? null },
                    {
                        label: 'Fecha de respuesta',
                        value: answeredAt && formatDateTime({ value: answeredAt })
                    }
                ]}
            />
        </Card>
    );
}
