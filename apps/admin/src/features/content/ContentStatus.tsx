import type { PublicationStatus } from '@repo/schemas';
import { Badge, type Tone } from '../../components/ui/Badge.tsx';
import { PUBLICATION_STATUS_LABELS } from '../../lib/labels.ts';
import type { ContentRow } from './content.api.ts';

const TONES: Readonly<Record<PublicationStatus, Tone>> = {
    draft: 'warning',
    published: 'success',
    archived: 'neutral'
};

/** Whether visitors can see something. */
export function ContentStatus({
    row: { status, deletedAt },
    label
}: {
    readonly row: Pick<ContentRow, 'status' | 'deletedAt'>;
    /** Where it has that state, if there are several places. */
    readonly label?: string;
}) {
    if (deletedAt !== null) return <Badge tone="danger">En la papelera</Badge>;
    return (
        <Badge tone={TONES[status]}>
            {label === undefined ? '' : `${label}: `}
            {PUBLICATION_STATUS_LABELS[status]}
        </Badge>
    );
}
