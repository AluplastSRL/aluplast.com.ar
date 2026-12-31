import type { CurrentUserResponse, OrderAdminDetail } from '@repo/schemas';

/** Steps that a user can apply to an order. The API has the same rules and decides. */
export function orderStepsFor({
    user,
    order
}: {
    readonly user: CurrentUserResponse;
    readonly order: Pick<OrderAdminDetail, 'status' | 'assigneeId'>;
}) {
    const canWrite = user.permissions.includes('orders:write');
    const canManage = canWrite && (user.role === 'admin' || order.assigneeId === user.id);
    return {
        canTake: canWrite && order.status === 'new',
        canAssign: canManage && order.status !== 'closed',
        canClose: canManage && order.status === 'in_progress',
        canReopen: canManage && order.status === 'closed',
        canAddNote: canWrite
    };
}
