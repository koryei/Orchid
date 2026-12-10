import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type OrderDetail,
  type OrderNotificationReceipt,
  type ListOrdersResponse,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the VTEX Orders API (PII version). */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vtex.local-orders-api--pii-version-1.0-openapi";
const SERVER_VERSION = "0.0.1";

const orderIdField = z.string().min(1).describe("ID of the order, e.g. v5195004lux-01");

const listOrdersSchema = z
  .object({
    f_creationDate: z
      .string()
      .min(1)
      .describe("Concatenated creationDate suffix and range, e.g. creationDate:[2021-11-01T00:00:00.000Z TO 2022-11-10T02:00:00.000Z]"),
    per_page: z.number().int().positive().describe("Number of orders per page"),
    page: z.number().int().positive().describe("Number of the page to be retrieved"),
    q: z.string().min(1).optional().describe("Full-text search over order ID, client e-mail, document or name"),
    f_hasInputInvoice: z
      .boolean()
      .optional()
      .describe("Return only orders with non null invoiceInput values"),
  })
  .strict();

const getOrderSchema = z
  .object({
    orderId: orderIdField,
    reason: z.string().min(1).optional().describe("Reason for requesting unmasked data"),
  })
  .strict();

const startHandlingSchema = z.object({ orderId: orderIdField }).strict();

const cancelOrderSchema = z
  .object({
    orderId: orderIdField,
    reason: z.string().min(1).optional().describe("Reason for cancelling the order"),
  })
  .strict();

const invoiceNotificationSchema = z
  .object({
    orderId: orderIdField,
    type: z.string().min(1).describe("Output for selling invoices, Input for return invoices"),
    issuedDate: z.string().min(1).describe("Issuance date of the invoice in ISO format"),
    invoiceNumber: z.string().min(1).describe("Number that identifies the invoice"),
    invoiceValue: z.string().min(1).describe("Total amount being invoiced in cents, as a string"),
    items: z
      .array(
        z
          .object({
            itemIndex: z.string().min(1).describe("Index of the SKU being invoiced"),
            price: z.number().int().describe("Total price of the SKU in cents"),
            quantity: z.number().int().positive().describe("Quantity of the SKU being invoiced"),
          })
          .strict()
      )
      .min(1)
      .describe("SKUs being invoiced"),
    invoiceKey: z.string().nullable().optional().describe("Invoice key"),
    invoiceUrl: z.string().nullable().optional().describe("URL of the invoice"),
    courier: z.string().nullable().optional().describe("Carrier name, only for tracking updates"),
    trackingNumber: z.string().nullable().optional().describe("Order tracking code, only for tracking updates"),
    trackingUrl: z.string().nullable().optional().describe("Tracking URL, only for tracking updates"),
    extraValue: z.number().int().optional().describe("Extra value in the invoice in cents"),
    cfop: z.string().optional().describe("Fiscal code used in Brazil"),
    volumes: z.number().int().optional().describe("Number of volumes in the invoice"),
  })
  .strict();

const sendPaymentNotificationSchema = z
  .object({
    orderId: orderIdField,
    paymentId: z.string().min(1).describe("ID of the payment"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "null" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_orders",
      description:
        "List orders matching search filters from POST /api/orders/extendsearch/orders. Returns masked order data with paging and stats.",
      method: "POST",
      path: "/api/orders/extendsearch/orders",
      operationId: "ListOrders2",
      inputSchema: listOrdersSchema,
      handler: (input) =>
        run(listOrdersSchema, input, async (parsed): Promise<ListOrdersResponse> =>
          client.listOrders(
            {
              f_creationDate: parsed.f_creationDate,
              per_page: parsed.per_page,
              page: parsed.page,
              q: parsed.q,
            },
            { f_hasInputInvoice: parsed.f_hasInputInvoice }
          )
        ),
    },
    {
      name: "get_order",
      description:
        "Retrieve full details of one order by ID from GET /api/orders/pvt/document/{orderId}. Pass reason to request unmasked data.",
      method: "GET",
      path: "/api/orders/pvt/document/{orderId}",
      operationId: "GetOrder2",
      inputSchema: getOrderSchema,
      handler: (input) =>
        run(getOrderSchema, input, async (parsed): Promise<OrderDetail> =>
          client.getOrder(parsed.orderId, { reason: parsed.reason })
        ),
    },
    {
      name: "start_handling_order",
      description:
        "Move an order into the handling workflow status with POST /api/orders/pvt/document/{orderId}/actions/start-handling. Returns 204 with no content on success.",
      method: "POST",
      path: "/api/orders/pvt/document/{orderId}/actions/start-handling",
      operationId: "StartHandling2",
      inputSchema: startHandlingSchema,
      handler: (input) => run(startHandlingSchema, input, async (parsed) => client.startHandling(parsed.orderId)),
    },
    {
      name: "cancel_order",
      description:
        "Cancel an order by ID with POST /api/orders/pvt/document/{orderId}/cancel. Returns the notification date, order ID and receipt protocol.",
      method: "POST",
      path: "/api/orders/pvt/document/{orderId}/cancel",
      operationId: "CancelOrder2",
      inputSchema: cancelOrderSchema,
      handler: (input) =>
        run(cancelOrderSchema, input, async (parsed): Promise<OrderNotificationReceipt> =>
          client.cancelOrder(parsed.orderId, { reason: parsed.reason })
        ),
    },
    {
      name: "order_invoice_notification",
      description:
        "Send invoice or tracking information to the marketplace with POST /api/orders/pvt/document/{orderId}/invoices.",
      method: "POST",
      path: "/api/orders/pvt/document/{orderId}/invoices",
      operationId: "InvoiceNotification2",
      inputSchema: invoiceNotificationSchema,
      handler: (input) =>
        run(invoiceNotificationSchema, input, async (parsed): Promise<OrderNotificationReceipt> =>
          client.invoiceNotification(parsed.orderId, {
            type: parsed.type,
            issuedDate: parsed.issuedDate,
            invoiceNumber: parsed.invoiceNumber,
            invoiceValue: parsed.invoiceValue,
            items: parsed.items,
            invoiceKey: parsed.invoiceKey,
            invoiceUrl: parsed.invoiceUrl,
            courier: parsed.courier,
            trackingNumber: parsed.trackingNumber,
            trackingUrl: parsed.trackingUrl,
            extraValue: parsed.extraValue,
            cfop: parsed.cfop,
            volumes: parsed.volumes,
          })
        ),
    },
    {
      name: "send_payment_notification",
      description:
        "Notify the payment of an order with POST /api/orders/pvt/document/{orderId}/payment/{paymentId}/notify-payment.",
      method: "POST",
      path: "/api/orders/pvt/document/{orderId}/payment/{paymentId}/notify-payment",
      operationId: "SendPaymentNotification2",
      inputSchema: sendPaymentNotificationSchema,
      handler: (input) =>
        run(sendPaymentNotificationSchema, input, async (parsed) =>
          client.sendPaymentNotification(parsed.orderId, parsed.paymentId)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
