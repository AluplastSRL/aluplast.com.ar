import { SITE_LABELS, SITES, type Site } from '@repo/schemas';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '../../components/ui/Badge.tsx';
import { Card, Row, Stack } from '../../components/ui/layout.tsx';
import { ErrorState, LoadingState } from '../../components/ui/messages.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { LineList } from '../../components/ui/ShortList.tsx';
import { Hint, TextLink } from '../../components/ui/text.tsx';
import { formatDateTime } from '../../lib/dates.ts';
import { BLOCK_INFO, blocksOf } from './block-info.ts';
import { findBlock, siteContentsQuery } from './sites.api.ts';

/** Fixed blocks of each site and whether they were filled. */
export function SitesPage() {
    return (
        <>
            <PageHeader
                title="Textos de los sitios"
                description="Portada, contacto y otras partes fijas. No tienen borrador: lo que guarde se ve de inmediato."
            />
            <Stack>
                {SITES.map((site) => (
                    <SiteCard key={site} site={site} />
                ))}
            </Stack>
        </>
    );
}

function SiteCard({ site }: { readonly site: Site }) {
    const { data, error, refetch } = useQuery(siteContentsQuery({ site }));
    return (
        <Card title={SITE_LABELS[site]}>
            {data === undefined && error === null && <LoadingState />}
            {data === undefined && error !== null && (
                <ErrorState error={error} onRetry={() => void refetch()} />
            )}
            {data !== undefined && (
                <LineList
                    items={blocksOf({ site }).map((key) => {
                        const { title, description } = BLOCK_INFO[key];
                        const row = findBlock({ items: data, key });
                        return {
                            id: key,
                            content: (
                                <>
                                    <Row>
                                        <TextLink
                                            to="/sitios/$sitio/$bloque/"
                                            params={{ sitio: site, bloque: key }}
                                            aria-label={`${title}: ${SITE_LABELS[site]}`}
                                        >
                                            {title}
                                        </TextLink>
                                        {row === null && <Badge tone="warning">Sin cargar</Badge>}
                                    </Row>
                                    <Hint>
                                        {description}
                                        {row !== null &&
                                            ` Última modificación: ${formatDateTime({ value: row.updatedAt })}.`}
                                    </Hint>
                                </>
                            )
                        };
                    })}
                />
            )}
        </Card>
    );
}
