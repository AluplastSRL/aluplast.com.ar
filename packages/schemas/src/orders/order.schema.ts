import { z } from 'zod';
import {
    emailSchema,
    freeText,
    idSchema,
    nameSchema,
    phoneSchema,
    positionSchema,
    singleLine,
    slugSchema,
    timestampFields,
    timestampSchema
} from '../common/fields.ts';
import {
    idParamsSchema,
    listOf,
    pageOf,
    paginationFields,
    searchQuerySchema
} from '../common/http.ts';
import { minorAmountSchema, moneySchema } from '../common/money.ts';
import {
    currencySchema,
    customerTypeSchema,
    finishKindSchema,
    orderEventTypeSchema,
    orderOutcomeSchema,
    orderStatusSchema,
    siteSchema
} from '../enums.ts';

/** Public reference. It identifies an order in a conversation and grants no access. */
export const orderReferenceSchema = z.string().regex(/^ALU-\d{4}-\d{6,}$/);

/** Personal data of the customer. It must never reach logs nor public responses. */
export const orderCustomerSchema = z.strictObject({
    name: nameSchema,
    email: emailSchema,
    phone: phoneSchema,
    locality: nameSchema,
    type: customerTypeSchema,
    companyName: nameSchema.nullable().optional(),
    taxId: singleLine({ max: 20 }).nullable().optional(),
    projectAddress: singleLine({ max: 300 }).nullable().optional()
});
export type OrderCustomer = z.infer<typeof orderCustomerSchema>;

const millimetres = z.int().min(1).max(100_000);

/** What the customer chose. A combination without variant is a special request. */
export const orderItemConfigurationSchema = z.strictObject({
    lineId: idSchema.nullable().optional(),
    finishIds: z
        .array(idSchema)
        .max(4)
        .refine((ids) => new Set(ids).size === ids.length, { message: 'Ids must be unique' })
        .optional(),
    widthMm: millimetres.nullable().optional(),
    heightMm: millimetres.nullable().optional(),
    depthMm: millimetres.nullable().optional()
});
export type OrderItemConfiguration = z.infer<typeof orderItemConfigurationSchema>;

/** Requested product. Prices are not accepted: the server calculates them. */
export const orderItemInsertSchema = z.strictObject({
    productId: idSchema,
    modelId: idSchema.nullable().optional(),
    variantId: idSchema.nullable().optional(),
    quantity: z.int().min(1).max(9999),
    configuration: orderItemConfigurationSchema.optional(),
    notes: freeText({ max: 1000 }).nullable().optional()
});
export type OrderItemInsert = z.infer<typeof orderItemInsertSchema>;

/** Quote order sent from a site. Repeating `idempotencyKey` never duplicates it. */
export const orderInsertSchema = z
    .strictObject({
        site: siteSchema,
        idempotencyKey: z.uuid(),
        customer: orderCustomerSchema,
        items: z.array(orderItemInsertSchema).min(1).max(50),
        message: freeText({ max: 3000 }).nullable().optional(),
        /** Hidden field: people leave it empty and automated senders fill it. */
        website: z.string().max(200).optional()
    })
    .meta({ id: 'OrderInsert' });
export type OrderInsert = z.infer<typeof orderInsertSchema>;

export const orderInsertResponseSchema = z
    .object({ reference: orderReferenceSchema, receivedAt: timestampSchema })
    .meta({ id: 'OrderReceipt' });
export type OrderInsertResponse = z.infer<typeof orderInsertResponseSchema>;

/** Stored order. */
export const orderSchema = z.object({
    id: idSchema,
    reference: orderReferenceSchema,
    site: siteSchema,
    status: orderStatusSchema,
    outcome: orderOutcomeSchema.nullable(),
    assigneeId: idSchema.nullable(),
    customerName: nameSchema,
    customerEmail: emailSchema,
    customerPhone: phoneSchema,
    customerLocality: nameSchema,
    customerType: customerTypeSchema,
    companyName: nameSchema.nullable(),
    taxId: z.string().nullable(),
    projectAddress: z.string().nullable(),
    message: z.string().nullable(),
    idempotencyKey: z.uuid(),
    payloadHash: z.string(),
    takenAt: timestampSchema.nullable(),
    closedAt: timestampSchema.nullable(),
    ...timestampFields
});
export type Order = z.infer<typeof orderSchema>;

/** Copy of what was offered at that moment. Later catalog changes never alter it. */
export const orderItemSnapshotSchema = z.strictObject({
    productName: z.string(),
    productSlug: slugSchema,
    modelCode: z.string().nullable(),
    modelName: z.string().nullable(),
    variantName: z.string().nullable(),
    lineName: z.string().nullable(),
    finishes: z.array(z.strictObject({ kind: finishKindSchema, name: z.string() }))
});
export type OrderItemSnapshot = z.infer<typeof orderItemSnapshotSchema>;

export const orderItemSchema = z.object({
    id: idSchema,
    orderId: idSchema,
    productId: idSchema.nullable(),
    modelId: idSchema.nullable(),
    variantId: idSchema.nullable(),
    quantity: z.int().min(1),
    configuration: orderItemConfigurationSchema,
    snapshot: orderItemSnapshotSchema,
    /** The chosen combination is not offered as a variant and must be consulted. */
    isSpecial: z.boolean(),
    /** Reference price of one unit when the order was sent. The seller confirms it. */
    unitPriceAmount: minorAmountSchema.nullable(),
    currency: currencySchema.nullable(),
    notes: z.string().nullable(),
    position: positionSchema
});
export type OrderItem = z.infer<typeof orderItemSchema>;

/** Extra data of an event, according to its type. */
export const orderEventDataSchema = z.strictObject({
    assigneeId: idSchema.nullable().optional(),
    outcome: orderOutcomeSchema.optional()
});
export type OrderEventData = z.infer<typeof orderEventDataSchema>;

/** Entry of the follow-up history. Entries are never edited nor deleted. */
export const orderEventSchema = z.object({
    id: idSchema,
    orderId: idSchema,
    type: orderEventTypeSchema,
    /** `null` when the customer or the system caused the event. */
    actorId: idSchema.nullable(),
    note: z.string().nullable(),
    data: orderEventDataSchema.nullable(),
    createdAt: timestampSchema
});
export type OrderEvent = z.infer<typeof orderEventSchema>;

const noteSchema = freeText({ max: 2000 });

export const orderAssignSchema = z.strictObject({
    assigneeId: idSchema,
    /** Who had the order when the person decided: if it changed, nothing is assigned. */
    previousAssigneeId: idSchema.nullable()
});
export type OrderAssign = z.infer<typeof orderAssignSchema>;

export const orderCloseSchema = z.strictObject({
    outcome: orderOutcomeSchema,
    note: noteSchema.nullable().optional()
});
export type OrderClose = z.infer<typeof orderCloseSchema>;

export const orderNoteInsertSchema = z.strictObject({ note: noteSchema });
export type OrderNoteInsert = z.infer<typeof orderNoteInsertSchema>;

export const orderIdParamsSchema = idParamsSchema;

/** `none` selects the orders that nobody has taken. */
export const orderAssigneeFilterSchema = z.union([z.literal('none'), idSchema]);

const orderFilterFields = {
    q: searchQuerySchema,
    site: siteSchema.optional(),
    status: orderStatusSchema.optional(),
    outcome: orderOutcomeSchema.optional(),
    assignee: orderAssigneeFilterSchema.optional(),
    /** Range over the reception date: `from` is included and `to` is excluded. */
    from: timestampSchema.optional(),
    to: timestampSchema.optional()
};

export const orderListQuerySchema = z.object({ ...paginationFields, ...orderFilterFields });
export type OrderListQuery = z.infer<typeof orderListQuerySchema>;

/** The CSV export accepts the filters of the list and has no pages. */
export const orderExportQuerySchema = z.object(orderFilterFields);
export type OrderExportQuery = z.infer<typeof orderExportQuerySchema>;

const personSchema = z.object({ id: idSchema, name: z.string() });

/** People who can receive an order: active users with permission to follow it. */
export const orderAssigneeListResponseSchema = listOf({ item: personSchema }).meta({
    id: 'OrderAssigneeList'
});
export type OrderAssigneeListResponse = z.infer<typeof orderAssigneeListResponseSchema>;

/** Panel order. The idempotency data stays inside the server. */
export const orderAdminResponseSchema = orderSchema
    .omit({ idempotencyKey: true, payloadHash: true })
    .extend({ assignee: personSchema.nullable(), itemCount: z.int().min(0) })
    .meta({ id: 'OrderAdmin' });
export type OrderAdminResponse = z.infer<typeof orderAdminResponseSchema>;

export const orderListResponseSchema = pageOf({ item: orderAdminResponseSchema }).meta({
    id: 'OrderAdminList'
});
export type OrderListResponse = z.infer<typeof orderListResponseSchema>;

export const orderAdminDetailSchema = orderAdminResponseSchema
    .extend({
        items: z.array(orderItemSchema),
        events: z.array(
            orderEventSchema.extend({
                actor: personSchema.nullable(),
                /** Who received the order, in the events that assign it. */
                assignee: personSchema.nullable()
            })
        ),
        /** One total per currency, only with the items that have a price. */
        referenceTotals: z.array(moneySchema.extend({ amount: z.int().min(0) })),
        /** Whether some item has no price, so the totals are partial. */
        hasUnpricedItems: z.boolean()
    })
    .meta({ id: 'OrderAdminDetail' });
export type OrderAdminDetail = z.infer<typeof orderAdminDetailSchema>;
