import type { CurrentUserResponse } from '@repo/schemas';
import { useQuery } from '@tanstack/react-query';
import { DetailList } from '../../components/ui/details.tsx';
import { Card } from '../../components/ui/layout.tsx';
import { ExternalLink, Quote } from '../../components/ui/text.tsx';
import { formatDay } from '../../lib/dates.ts';
import { REVIEW_SOURCE_LABELS } from '../../lib/labels.ts';
import { ContentLoader } from '../content/ContentHeader.tsx';
import { ContentView } from '../content/ContentView.tsx';
import { unknownBranch } from './page-texts.ts';
import { branchSection, reviewSection } from './sections.ts';

/** Shows what a customer wrote. Nobody changes it. */
export function ReviewPage({
    id,
    user
}: {
    readonly id: string;
    readonly user: CurrentUserResponse;
}) {
    const branches = useQuery(branchSection.api.allQuery());
    return (
        <ContentLoader id={id} section={reviewSection}>
            {(row) => (
                <ContentView
                    section={reviewSection}
                    user={user}
                    row={row}
                    note="Es la opinión de un cliente, por eso no se puede modificar. Puede elegir si se ve en los sitios."
                >
                    <Card title="Reseña">
                        <DetailList
                            items={[
                                { label: 'Puntaje', value: `${row.rating} de 5` },
                                {
                                    label: 'Texto',
                                    value:
                                        row.text === null ? 'Sin texto' : <Quote>{row.text}</Quote>
                                },
                                {
                                    label: 'Fecha',
                                    value: row.reviewedAt && formatDay({ value: row.reviewedAt })
                                },
                                { label: 'Origen', value: REVIEW_SOURCE_LABELS[row.source] },
                                {
                                    label: 'Sucursal',
                                    value:
                                        row.branchId &&
                                        (branches.data?.find((one) => one.id === row.branchId)
                                            ?.name ??
                                            unknownBranch(branches))
                                },
                                {
                                    label: 'Enlace',
                                    value: row.sourceUrl && (
                                        <ExternalLink href={row.sourceUrl} isNewTab>
                                            Ver la reseña original
                                        </ExternalLink>
                                    )
                                }
                            ]}
                        />
                    </Card>
                </ContentView>
            )}
        </ContentLoader>
    );
}
