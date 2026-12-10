/**
 * Semantic MCP server for the VTEX Orders API.
 *
 * Each OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to {@link VtexOrdersClient}.
 */
import { z } from "zod";
import { VtexOrdersClient, type ClientConfig, type ListOrdersQuery } from "./client.js";

const orderId = z.string().min(1).describe("Order ID or sequence reference, e.g. '1172452900788-01' or 'seq501456'.");
const invoiceNumber = z.string().min(1).describe("Number that identifies the invoice.");
const paymentId = z.string().min(1).describe("VTEX payment identifier.");

const emptyInput = z.object({}).strict();

const listOrdersShape = {
  orderBy: z.string().optional().describe("Concatenated {{OrderField}},{{OrderType}}, e.g. 'creationDate,desc'."),
  page: z.number().int().positive().optional().describe("Page number, limited to 30 pages."),
  per_page: z.number().int().positive().max(100).optional().describe("Orders per page, up to 100."),
  f_creationDate: z
    .string()
    .min(1)
    .describe("Creation date range, e.g. 'creationDate:[2016-01-01T02:00:00.000Z TO 2021-01-01T01:59:59.999Z]'."),
  f_hasInputInvoice: z.boolean().optional().describe("Only orders with non-null invoiceInput values."),
  q: z.string().optional().describe("Fulltext search across order ID, client email, document and name."),
  utc: z.number().int().optional().describe("Time zone offset applied to the orders' dates."),
  f_shippingEstimate: z.string().optional().describe("Shipping estimate filter, e.g. '0.days'."),
  f_invoicedDate: z.string().optional().describe("Invoiced date range filter."),
  f_authorizedDate: z.string().optional().describe("Authorized date range filter."),
  f_UtmSource: z.string().optional().describe("UTM source filter."),
  f_sellerNames: z.string().optional().describe("Seller name filter."),
  f_callCenterOperatorName: z.string().optional().describe("Call center operator filter."),
  f_salesChannel: z.string().optional().describe("Sales channel (trade policy) name filter."),
  salesChannelId: z.string().optional().describe("Sales channel ID filter."),
  f_affiliateId: z.string().optional().describe("Affiliate ID filter."),
  f_status: z.string().optional().describe("Order status filter, e.g. 'ready-for-handling'."),
  incompleteOrders: z.boolean().optional().describe("Whether to return incomplete orders."),
  f_paymentNames: z.string().optional().describe("Payment type filter."),
  f_RnB: z.string().optional().describe("Rates and benefits (promotions) filter."),
  searchField: z.string().optional().describe("Search by SKU, gift list, TID, PID or NSU."),
  f_isInstore: z.boolean().optional().describe("Whether orders were made via inStore."),
};

const changePayload = z
  .object({
    requestId: z.string().optional().describe("Idempotency key for the change request."),
    reason: z.string().min(1).describe("Text explaining the order change."),
    discountValue: z.number().int().optional().describe("Discount applied in cents."),
    incrementValue: z.number().int().optional().describe("Increment applied in cents."),
    itemsAdded: z
      .array(
        z
          .object({ id: z.string().min(1), quantity: z.number().int().positive(), price: z.number().int().optional() })
          .strict()
      )
      .optional()
      .describe("Items added to the order."),
    itemsRemoved: z
      .array(
        z
          .object({ id: z.string().min(1), quantity: z.number().int().positive(), price: z.number().int().optional() })
          .strict()
      )
      .optional()
      .describe("Items removed from the order."),
  })
  .strict();

const invoicePayload = z
  .object({
    type: z.enum(["Input", "Output"]).describe("Invoice type: Output for sales, Input for returns."),
    issuanceDate: z.string().min(1).describe("Issuance date and time of the invoice."),
    invoiceNumber: z.string().min(1).describe("Number that identifies the invoice."),
    invoiceValue: z.string().min(1).describe("Total amount invoiced in cents, without decimal separator."),
    items: z
      .array(
        z
          .object({
            id: z.string().min(1).describe("SKU ID being invoiced."),
            price: z.number().int().describe("Total price in cents."),
            quantity: z.number().int().describe("Quantity being invoiced."),
            description: z.string().optional().describe("Additional information about the SKU."),
          })
          .strict()
      )
      .describe("SKUs being invoiced."),
    invoiceKey: z.string().nullable().optional().describe("Invoice key."),
    invoiceUrl: z.string().nullable().optional().describe("URL of the invoice."),
    courier: z.string().nullable().optional().describe("Carrier responsible for the delivery."),
    trackingNumber: z.string().nullable().optional().describe("Tracking number code."),
    trackingUrl: z.string().nullable().optional().describe("Tracking URL."),
    dispatchedDate: z.string().nullable().optional().describe("Order dispatch date."),
    embeddedInvoice: z.string().nullable().optional().describe("XML text of the invoice."),
  })
  .strict();

const trackingPayload = z
  .object({
    trackingNumber: z.string().min(1).describe("Number code that identifies the order tracking."),
    trackingUrl: z.string().optional().describe("URL used to track the order."),
    courier: z.string().optional().describe("Carrier responsible for the delivery."),
    dispatchedDate: z.string().optional().describe("Order dispatch date."),
  })
  .strict();

const trackingEventSchema = z
  .object({ city: z.string(), date: z.string(), description: z.string(), state: z.string() })
  .strict();

const trackingStatusPayload = z
  .object({
    isDelivered: z.boolean().describe("Whether the order has been delivered."),
    deliveredDate: z.string().optional().describe("Delivery date and time."),
    events: z.array(trackingEventSchema).optional().describe("Tracking events to append."),
  })
  .strict();

const filterSchema = z
  .object({
    type: z.enum(["FromWorkflow", "FromOrders"]).describe("Filtering strategy for feed or hook events."),
    status: z.array(z.string()).optional().describe("Statuses to filter, used with FromWorkflow."),
    expression: z.string().optional().describe("JSONata expression, used with FromOrders."),
    disableSingleFire: z.boolean().optional().describe("Whether a given order may appear more than once."),
  })
  .strict();

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: VtexOrdersClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(input);
      return definition.handler(parsed, context);
    },
  };
}

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "vtex_GetWindowToChangeSeller",
    description: "Get the marketplace window to change seller, measured in days.",
    method: "GET",
    path: "/api/checkout/pvt/configuration/window-to-change-seller",
    operationId: "GetWindowToChangeSeller",
    inputSchema: emptyInput,
    handler: (_input: unknown, { client }) => client.getWindowToChangeSeller(),
  }),
  defineTool({
    name: "vtex_UpdateWindowToChangeSeller",
    description: "Update the marketplace window to change seller.",
    method: "POST",
    path: "/api/checkout/pvt/configuration/window-to-change-seller",
    operationId: "UpdateWindowToChangeSeller",
    inputSchema: z
      .object({
        waitingTime: z.number().int().describe("Days during which another seller may be assigned to the order."),
      })
      .strict(),
    handler: (input: { waitingTime: number }, { client }) => client.updateWindowToChangeSeller(input),
  }),
  defineTool({
    name: "vtex_StatusCompleted",
    description: "List order export reports with status 'Completed'.",
    method: "GET",
    path: "/api/oms/pvt/admin/reports/completed",
    operationId: "StatusCompleted",
    inputSchema: emptyInput,
    handler: (_input: unknown, { client }) => client.statusCompleted(),
  }),
  defineTool({
    name: "vtex_StatusInProgress",
    description: "List order export reports with status 'In Progress'.",
    method: "GET",
    path: "/api/oms/pvt/admin/reports/inprogress",
    operationId: "StatusInProgress",
    inputSchema: emptyInput,
    handler: (_input: unknown, { client }) => client.statusInProgress(),
  }),
  defineTool({
    name: "vtex_Getfeedorderstatus",
    description: "Get feed order status (deprecated Feed v2 endpoint).",
    method: "GET",
    path: "/api/oms/pvt/feed/orders/status",
    operationId: "Getfeedorderstatus",
    inputSchema: z.object({ maxLot: z.string().min(1).describe("Lot quantity to retrieve.") }).strict(),
    handler: (input: { maxLot: string }, { client }) => client.getFeedOrderStatus(input.maxLot),
  }),
  defineTool({
    name: "vtex_ListOrders",
    description: "List orders according to the given filters.",
    method: "GET",
    path: "/api/oms/pvt/orders",
    operationId: "ListOrders",
    inputSchema: z.object(listOrdersShape).strict(),
    handler: (input: ListOrdersQuery, { client }) => client.listOrders(input),
  }),
  defineTool({
    name: "vtex_GetOrder",
    description: "Get order details by order ID or sequence.",
    method: "GET",
    path: "/api/oms/pvt/orders/{orderId}",
    operationId: "GetOrder",
    inputSchema: z.object({ orderId }).strict(),
    handler: (input: { orderId: string }, { client }) => client.getOrder(input.orderId),
  }),
  defineTool({
    name: "vtex_CancelOrder",
    description: "Cancel an order by its order ID.",
    method: "POST",
    path: "/api/oms/pvt/orders/{orderId}/cancel",
    operationId: "CancelOrder",
    inputSchema: z.object({ orderId, reason: z.string().optional().describe("Reason for cancelling the order.") }).strict(),
    handler: (input: { orderId: string; reason?: string }, { client }) =>
      client.cancelOrder(input.orderId, input.reason === undefined ? {} : { reason: input.reason }),
  }),
  defineTool({
    name: "vtex_RegisterChange",
    description: "Register a change on an order: add or remove items, apply discounts or increments.",
    method: "POST",
    path: "/api/oms/pvt/orders/{orderId}/changes",
    operationId: "RegisterChange",
    inputSchema: z.object({ orderId, change: changePayload }).strict(),
    handler: (input: { orderId: string; change: z.infer<typeof changePayload> }, { client }) =>
      client.registerChange(input.orderId, input.change),
  }),
  defineTool({
    name: "vtex_GetConversation",
    description: "Retrieve the conversation messages of an order.",
    method: "GET",
    path: "/api/oms/pvt/orders/{orderId}/conversation-message",
    operationId: "GetConversation",
    inputSchema: z
      .object({ orderId, reason: z.string().optional().describe("Reason for requesting unmasked data.") })
      .strict(),
    handler: (input: { orderId: string; reason?: string }, { client }) => client.getConversation(input.orderId, input.reason),
  }),
  defineTool({
    name: "vtex_AddLog",
    description: "Add a log entry to the order interactions array.",
    method: "POST",
    path: "/api/oms/pvt/orders/{orderId}/interactions",
    operationId: "AddLog",
    inputSchema: z
      .object({
        orderId,
        source: z.string().min(1).describe("Source of the interaction log."),
        message: z.string().min(1).describe("Message of the interaction log."),
      })
      .strict(),
    handler: (input: { orderId: string; source: string; message: string }, { client }) =>
      client.addLog(input.orderId, { source: input.source, message: input.message }),
  }),
  defineTool({
    name: "vtex_InvoiceNotification",
    description: "Send the invoice of an order, marking it as invoiced.",
    method: "POST",
    path: "/api/oms/pvt/orders/{orderId}/invoice",
    operationId: "InvoiceNotification",
    inputSchema: z.object({ orderId, invoice: invoicePayload }).strict(),
    handler: (input: { orderId: string; invoice: z.infer<typeof invoicePayload> }, { client }) =>
      client.invoiceNotification(input.orderId, input.invoice),
  }),
  defineTool({
    name: "vtex_Updatepartialinvoice.SendTrackingNumber",
    description: "Update the order's partial invoice by sending a tracking number.",
    method: "PATCH",
    path: "/api/oms/pvt/orders/{orderId}/invoice/{invoiceNumber}",
    operationId: "Updatepartialinvoice.SendTrackingNumber",
    inputSchema: z.object({ orderId, invoiceNumber, tracking: trackingPayload }).strict(),
    handler: (input: { orderId: string; invoiceNumber: string; tracking: z.infer<typeof trackingPayload> }, { client }) =>
      client.sendTrackingNumber(input.orderId, input.invoiceNumber, input.tracking),
  }),
  defineTool({
    name: "vtex_UpdateTrackingStatus",
    description: "Send a tracking event to an order that already has a tracking number.",
    method: "PUT",
    path: "/api/oms/pvt/orders/{orderId}/invoice/{invoiceNumber}/tracking",
    operationId: "UpdateTrackingStatus",
    inputSchema: z.object({ orderId, invoiceNumber, trackingStatus: trackingStatusPayload }).strict(),
    handler: (
      input: { orderId: string; invoiceNumber: string; trackingStatus: z.infer<typeof trackingStatusPayload> },
      { client }
    ) => client.updateTrackingStatus(input.orderId, input.invoiceNumber, input.trackingStatus),
  }),
  defineTool({
    name: "vtex_GetPaymenttransaction",
    description: "Retrieve the payment transaction details of an order.",
    method: "GET",
    path: "/api/oms/pvt/orders/{orderId}/payment-transaction",
    operationId: "GetPaymenttransaction",
    inputSchema: z.object({ orderId }).strict(),
    handler: (input: { orderId: string }, { client }) => client.getPaymentTransaction(input.orderId),
  }),
  defineTool({
    name: "vtex_SendPaymentNotification",
    description: "Send a payment notification for a given order payment.",
    method: "POST",
    path: "/api/oms/pvt/orders/{orderId}/payments/{paymentId}/payment-notification",
    operationId: "SendPaymentNotification",
    inputSchema: z.object({ orderId, paymentId }).strict(),
    handler: (input: { orderId: string; paymentId: string }, { client }) =>
      client.sendPaymentNotification(input.orderId, input.paymentId),
  }),
  defineTool({
    name: "vtex_StartHandling",
    description: "Move an order into the handling status.",
    method: "POST",
    path: "/api/oms/pvt/orders/{orderId}/start-handling",
    operationId: "StartHandling",
    inputSchema: z.object({ orderId }).strict(),
    handler: (input: { orderId: string }, { client }) => client.startHandling(input.orderId),
  }),
  defineTool({
    name: "vtex_Userorderslist",
    description: "List all orders of a given client email.",
    method: "GET",
    path: "/api/oms/user/orders",
    operationId: "Userorderslist",
    inputSchema: z
      .object({
        clientEmail: z.string().min(1).describe("Customer email."),
        page: z.string().min(1).describe("Page number for result pagination."),
        per_page: z.string().min(1).describe("Page quantity for result pagination."),
      })
      .strict(),
    handler: (input: { clientEmail: string; page: string; per_page: string }, { client }) => client.userOrdersList(input),
  }),
  defineTool({
    name: "vtex_Userorderdetails",
    description: "List all details of a user's order from the client's perspective.",
    method: "GET",
    path: "/api/oms/user/orders/{orderId}",
    operationId: "Userorderdetails",
    inputSchema: z.object({ orderId, clientEmail: z.string().min(1).describe("Customer email.") }).strict(),
    handler: (input: { orderId: string; clientEmail: string }, { client }) =>
      client.userOrderDetails(input.orderId, input.clientEmail),
  }),
  defineTool({
    name: "vtex_TestJSONataExpression",
    description: "Test a JSON document against a JSONata expression.",
    method: "POST",
    path: "/api/orders/expressions/jsonata",
    operationId: "TestJSONataExpression",
    inputSchema: z
      .object({
        Document: z.string().describe("JSON document serialized as a string."),
        Expression: z.string().describe("JSONata expression to evaluate."),
      })
      .strict(),
    handler: (input: { Document: string; Expression: string }, { client }) => client.testJsonataExpression(input),
  }),
  defineTool({
    name: "vtex_Getfeedorderstatus1",
    description: "Retrieve items from the orders feed queue.",
    method: "GET",
    path: "/api/orders/feed",
    operationId: "Getfeedorderstatus1",
    inputSchema: z.object({ maxlot: z.string().min(1).describe("Lot quantity to retrieve, maximum 10.") }).strict(),
    handler: (input: { maxlot: string }, { client }) => client.getFeedItems(input.maxlot),
  }),
  defineTool({
    name: "vtex_Commititemfeedorderstatus",
    description: "Commit items in the orders feed queue.",
    method: "POST",
    path: "/api/orders/feed",
    operationId: "Commititemfeedorderstatus",
    inputSchema: z
      .object({ handles: z.array(z.string().min(1)).min(1).describe("List of item handles to commit.") })
      .strict(),
    handler: (input: { handles: string[] }, { client }) => client.commitFeedItems(input),
  }),
  defineTool({
    name: "vtex_FeedConfigurationDelete",
    description: "Delete the orders feed configuration.",
    method: "DELETE",
    path: "/api/orders/feed/config",
    operationId: "FeedConfigurationDelete",
    inputSchema: emptyInput,
    handler: (_input: unknown, { client }) => client.deleteFeedConfiguration(),
  }),
  defineTool({
    name: "vtex_GetFeedConfiguration",
    description: "Get the current orders feed configuration.",
    method: "GET",
    path: "/api/orders/feed/config",
    operationId: "GetFeedConfiguration",
    inputSchema: emptyInput,
    handler: (_input: unknown, { client }) => client.getFeedConfiguration(),
  }),
  defineTool({
    name: "vtex_FeedConfiguration",
    description: "Create or update the orders feed configuration.",
    method: "POST",
    path: "/api/orders/feed/config",
    operationId: "FeedConfiguration",
    inputSchema: z
      .object({
        filter: filterSchema,
        queue: z
          .object({
            MessageRetentionPeriodInSeconds: z.number().int().positive().optional(),
            visibilityTimeoutInSeconds: z.number().int().positive().optional(),
          })
          .strict(),
      })
      .strict(),
    handler: (
      input: {
        filter: z.infer<typeof filterSchema>;
        queue: { MessageRetentionPeriodInSeconds?: number; visibilityTimeoutInSeconds?: number };
      },
      { client }
    ) => client.configureFeed(input),
  }),
  defineTool({
    name: "vtex_DeleteHookConfiguration",
    description: "Delete the orders hook configuration.",
    method: "DELETE",
    path: "/api/orders/hook/config",
    operationId: "DeleteHookConfiguration",
    inputSchema: emptyInput,
    handler: (_input: unknown, { client }) => client.deleteHookConfiguration(),
  }),
  defineTool({
    name: "vtex_GetHookConfiguration",
    description: "Get the orders hook configuration details.",
    method: "GET",
    path: "/api/orders/hook/config",
    operationId: "GetHookConfiguration",
    inputSchema: z
      .object({
        clientEmail: z.string().optional().describe("Customer email."),
        page: z.string().optional().describe("Page number for result pagination."),
        per_page: z.string().optional().describe("Page quantity for result pagination."),
      })
      .strict(),
    handler: (input: { clientEmail?: string; page?: string; per_page?: string }, { client }) =>
      client.getHookConfiguration(input),
  }),
  defineTool({
    name: "vtex_HookConfiguration",
    description: "Create or update the orders hook configuration.",
    method: "POST",
    path: "/api/orders/hook/config",
    operationId: "HookConfiguration",
    inputSchema: z
      .object({
        filter: filterSchema,
        hook: z
          .object({
            url: z.string().min(1).describe("Endpoint that receives the order updates."),
            headers: z.record(z.string()).optional().describe("Headers sent with each hook call."),
          })
          .strict(),
      })
      .strict(),
    handler: (
      input: { filter: z.infer<typeof filterSchema>; hook: { url: string; headers?: Record<string, string> } },
      { client }
    ) => client.configureHook(input),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new VtexOrdersClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
