import {
    ORDER_OUTCOME_LABELS,
    ORDER_STATUS_LABELS,
    type OrderOutcome,
    type OrderStatus
} from '@repo/schemas';
import { Badge, type Tone } from '../../components/ui/Badge.tsx';

const TONES: Readonly<Record<OrderStatus, Tone>> = {
    new: 'warning',
    in_progress: 'info',
    closed: 'neutral'
};

/** State of an order, with its result when it is closed. */
export function OrderStatusBadge({
    order: { status, outcome }
}: {
    readonly order: { readonly status: OrderStatus; readonly outcome: OrderOutcome | null };
}) {
    if (outcome === null) return <Badge tone={TONES[status]}>{ORDER_STATUS_LABELS[status]}</Badge>;
    return (
        <Badge tone={outcome === 'sale' ? 'success' : TONES[status]}>
            {ORDER_STATUS_LABELS[status]}: {ORDER_OUTCOME_LABELS[outcome].toLowerCase()}
        </Badge>
    );
}
