import { type ProductAdminListItem, SITE_LABELS } from '@repo/schemas';
import { Badge } from '../../components/ui/Badge.tsx';
import { Row } from '../../components/ui/layout.tsx';
import { ContentStatus } from '../content/ContentStatus.tsx';

/** State of a product in each site. */
export function SiteStatuses({
    publications,
    deletedAt
}: Pick<ProductAdminListItem, 'deletedAt'> & {
    readonly publications: readonly Pick<
        ProductAdminListItem['publications'][number],
        'site' | 'status'
    >[];
}) {
    if (deletedAt !== null) return <Badge tone="danger">En la papelera</Badge>;
    if (publications.length === 0) return <Badge tone="neutral">En ningún sitio</Badge>;
    return (
        <Row>
            {publications.map(({ site, status }) => (
                <ContentStatus key={site} label={SITE_LABELS[site]} row={{ status, deletedAt }} />
            ))}
        </Row>
    );
}
