import { INQUIRY_STATUS_LABELS, type InquiryStatus } from '@repo/schemas';
import { Badge } from '../../components/ui/Badge.tsx';

/** State of an inquiry. */
export function InquiryStatusBadge({ status }: { readonly status: InquiryStatus }) {
    return (
        <Badge tone={status === 'new' ? 'warning' : 'success'}>
            {INQUIRY_STATUS_LABELS[status]}
        </Badge>
    );
}
