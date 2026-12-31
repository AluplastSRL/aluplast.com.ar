import {
    FINISH_KIND_LABELS,
    ORDER_OUTCOME_LABELS,
    type OrderAdminDetail,
    type OrderItem
} from '@repo/schemas';

type OrderEvent = OrderAdminDetail['events'][number];

/** What the customer chose for one product, one text for each choice. */
export function describeItem({
    item: { snapshot, configuration }
}: {
    readonly item: Pick<OrderItem, 'snapshot' | 'configuration'>;
}): string[] {
    const { modelCode, modelName, variantName, lineName, finishes } = snapshot;
    const model = [modelCode, modelName].filter((text) => text !== null).join(' ');
    const measures = [
        ['ancho', configuration.widthMm],
        ['alto', configuration.heightMm],
        ['profundidad', configuration.depthMm]
    ].flatMap(([name, value]) => (value == null ? [] : `${name} ${value} mm`));
    return [
        model === '' ? null : `Modelo: ${model}`,
        variantName,
        lineName === null ? null : `Línea: ${lineName}`,
        ...finishes.map(({ kind, name }) => `${FINISH_KIND_LABELS[kind]}: ${name}`),
        measures.length === 0 ? null : `Medidas: ${measures.join(', ')}`
    ].filter((text) => text !== null);
}

/** Entry of the history in one sentence. */
export function describeEvent({ type, actor, assignee, data }: OrderEvent): string {
    const who = actor?.name ?? 'El sistema';
    switch (type) {
        case 'created':
            return 'Se recibió el pedido';
        case 'taken':
            return `${who} tomó el pedido`;
        case 'assigned':
            return assignee?.id === actor?.id
                ? `${who} se asignó el pedido`
                : `${who} asignó el pedido a ${assignee?.name ?? 'otra persona'}`;
        case 'closed':
            return data?.outcome === undefined
                ? `${who} cerró el pedido`
                : `${who} cerró el pedido: ${ORDER_OUTCOME_LABELS[data.outcome].toLowerCase()}`;
        case 'reopened':
            return `${who} reabrió el pedido`;
        case 'note':
            return `${who} agregó una nota`;
    }
}
