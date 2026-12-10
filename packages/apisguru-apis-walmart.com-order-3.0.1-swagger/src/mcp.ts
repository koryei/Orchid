import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiResponse,
  type ClientOptions,
  type OrdersQuery,
  type ReleasedOrdersQuery,
  type RequestOptions,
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

/** Semantic MCP server exposing every operation of the Walmart Orders API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-walmart.com-order-3.0.1-swagger";
const SERVER_VERSION = "3.0.1";

const purchaseOrderId = z.string().min(1).describe("Purchase Order ID");
const nextCursor = z
  .string()
  .min(1)
  .describe("Pagination cursor copied from the nextCursor link of a previous response");
const shipNode = z.string().min(1).optional().describe("Ship Node");
const body = z
  .string()
  .optional()
  .describe("Raw request body document (XML or JSON string) sent with the call");
const signal = z
  .custom<AbortSignal>((value) => typeof value === "object" && value !== null && "aborted" in value)
  .optional()
  .describe("Abort signal cancelling the in-flight request");

const ordersQuerySchema = z
  .object({
    shipNode,
    sku: z.string().min(1).optional().describe("Retrieve all orders with the specified SKU"),
    customerOrderId: z.string().min(1).optional().describe("Customer order ID filter"),
    purchaseOrderId: z.string().min(1).optional().describe("Purchase order ID filter"),
    status: z.string().min(1).optional().describe("Order status filter"),
    createdStartDate: z.string().min(1).optional().describe("Created after this date or timestamp"),
    createdEndDate: z.string().min(1).optional().describe("Created before this date or timestamp"),
    fromExpectedShipDate: z
      .string()
      .min(1)
      .optional()
      .describe("Order lines with expected ship date after this date"),
    toExpectedShipDate: z
      .string()
      .min(1)
      .optional()
      .describe("Order lines with expected ship date before this date"),
    limit: z
      .number()
      .int()
      .positive()
      .max(200)
      .optional()
      .describe("Number of orders to return (max 200)"),
    body,
    signal,
  })
  .strict();

const releasedOrdersSchema = z
  .object({
    shipNode,
    createdStartDate: z.string().min(1).describe("Created after this date or timestamp (required)"),
    limit: z.number().int().positive().max(200).optional().describe("Number of orders to return (max 200)"),
    body,
    signal,
  })
  .strict();

const nextCursorReleasedSchema = z
  .object({
    nextCursor,
    body,
    signal,
  })
  .strict();

const orderByIdSchema = z
  .object({
    purchaseOrderId,
    shipNode,
    body,
    signal,
  })
  .strict();

const orderActionSchema = z
  .object({
    purchaseOrderId,
    shipNode,
    body,
    signal,
  })
  .strict();

const nextCursorOrdersSchema = z
  .object({
    nextCursor,
    body,
    signal,
  })
  .strict();

function textResult(data: ApiResponse): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "" : JSON.stringify(data);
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

function toRequestOptions(parsed: {
  shipNode?: string;
  body?: string;
  signal?: AbortSignal;
}): RequestOptions {
  const options: RequestOptions = {};
  if (parsed.shipNode !== undefined) {
    options.shipNode = parsed.shipNode;
  }
  if (parsed.body !== undefined) {
    options.body = parsed.body;
  }
  if (parsed.signal !== undefined) {
    options.signal = parsed.signal;
  }
  return options;
}

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<ApiResponse>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_all_orders",
      description:
        "List all orders matching the query filters (ship node, SKU, customer order, status, date ranges, limit) from GET /v3/orders.",
      method: "GET",
      path: "/v3/orders",
      operationId: "getAllOrders",
      inputSchema: ordersQuerySchema,
      handler: (input) =>
        run(ordersQuerySchema, input, async (parsed) => {
          const query: OrdersQuery = {};
          if (parsed.shipNode !== undefined) query.shipNode = parsed.shipNode;
          if (parsed.sku !== undefined) query.sku = parsed.sku;
          if (parsed.customerOrderId !== undefined) query.customerOrderId = parsed.customerOrderId;
          if (parsed.purchaseOrderId !== undefined) query.purchaseOrderId = parsed.purchaseOrderId;
          if (parsed.status !== undefined) query.status = parsed.status;
          if (parsed.createdStartDate !== undefined) query.createdStartDate = parsed.createdStartDate;
          if (parsed.createdEndDate !== undefined) query.createdEndDate = parsed.createdEndDate;
          if (parsed.fromExpectedShipDate !== undefined) {
            query.fromExpectedShipDate = parsed.fromExpectedShipDate;
          }
          if (parsed.toExpectedShipDate !== undefined) {
            query.toExpectedShipDate = parsed.toExpectedShipDate;
          }
          if (parsed.limit !== undefined) query.limit = parsed.limit;
          return client.getAllOrders(query, toRequestOptions(parsed));
        }),
    },
    {
      name: "get_released_orders",
      description:
        "List released orders that were created and are ready for fulfilment from GET /v3/orders/released.",
      method: "GET",
      path: "/v3/orders/released",
      operationId: "getReleasedOrders",
      inputSchema: releasedOrdersSchema,
      handler: (input) =>
        run(releasedOrdersSchema, input, async (parsed) => {
          const query: ReleasedOrdersQuery = { createdStartDate: parsed.createdStartDate };
          if (parsed.shipNode !== undefined) query.shipNode = parsed.shipNode;
          if (parsed.limit !== undefined) query.limit = parsed.limit;
          return client.getReleasedOrders(query, toRequestOptions(parsed));
        }),
    },
    {
      name: "get_next_cursor_released_orders",
      description:
        "Retrieve the next page of released orders using the nextCursor value from a previous response (GET /v3/orders/released{nextCursor}).",
      method: "GET",
      path: "/v3/orders/released{nextCursor}",
      operationId: "getNextCursorReleasedOrders",
      inputSchema: nextCursorReleasedSchema,
      handler: (input) =>
        run(nextCursorReleasedSchema, input, async (parsed) =>
          client.getNextCursorReleasedOrders(parsed.nextCursor, toRequestOptions(parsed))
        ),
    },
    {
      name: "get_order_by_purchase_order_id",
      description: "Display the details of a specific order by purchase order ID from GET /v3/orders/{purchaseOrderId}.",
      method: "GET",
      path: "/v3/orders/{purchaseOrderId}",
      operationId: "getOrderByPurchaseOrderId",
      inputSchema: orderByIdSchema,
      handler: (input) =>
        run(orderByIdSchema, input, async (parsed) => {
          const query = parsed.shipNode === undefined ? {} : { shipNode: parsed.shipNode };
          return client.getOrderByPurchaseOrderId(
            parsed.purchaseOrderId,
            query,
            toRequestOptions(parsed)
          );
        }),
    },
    {
      name: "acknowledge_orders",
      description:
        "Acknowledge an entire order including all order lines; Walmart requires acknowledgement within four hours of receipt (POST /v3/orders/{purchaseOrderId}/acknowledge).",
      method: "POST",
      path: "/v3/orders/{purchaseOrderId}/acknowledge",
      operationId: "acknowledgeOrders",
      inputSchema: orderActionSchema,
      handler: (input) =>
        run(orderActionSchema, input, async (parsed) =>
          client.acknowledgeOrders(parsed.purchaseOrderId, toRequestOptions(parsed))
        ),
    },
    {
      name: "cancel_order",
      description:
        "Cancel one or more order lines; a purchaseOrderLineNumber is required in the request body (POST /v3/orders/{purchaseOrderId}/cancel).",
      method: "POST",
      path: "/v3/orders/{purchaseOrderId}/cancel",
      operationId: "cancelOrder",
      inputSchema: orderActionSchema,
      handler: (input) =>
        run(orderActionSchema, input, async (parsed) =>
          client.cancelOrder(parsed.purchaseOrderId, toRequestOptions(parsed))
        ),
    },
    {
      name: "refund_order",
      description:
        "Refund one or more shipped order lines; the response contains the order with the refunded line item (POST /v3/orders/{purchaseOrderId}/refund).",
      method: "POST",
      path: "/v3/orders/{purchaseOrderId}/refund",
      operationId: "refundOrder",
      inputSchema: orderActionSchema,
      handler: (input) =>
        run(orderActionSchema, input, async (parsed) =>
          client.refundOrder(parsed.purchaseOrderId, toRequestOptions(parsed))
        ),
    },
    {
      name: "shipping_order",
      description:
        "Mark order lines as shipped and trigger the customer charge; orders must be acknowledged first (POST /v3/orders/{purchaseOrderId}/shipping).",
      method: "POST",
      path: "/v3/orders/{purchaseOrderId}/shipping",
      operationId: "shippingOrder",
      inputSchema: orderActionSchema,
      handler: (input) =>
        run(orderActionSchema, input, async (parsed) =>
          client.shippingOrder(parsed.purchaseOrderId, toRequestOptions(parsed))
        ),
    },
    {
      name: "get_all_orders_next",
      description:
        "Retrieve the next page of all orders using the nextCursor value from a previous response (GET /v3/orders{nextCursor}).",
      method: "GET",
      path: "/v3/orders{nextCursor}",
      operationId: "getAllOrdersNext",
      inputSchema: nextCursorOrdersSchema,
      handler: (input) =>
        run(nextCursorOrdersSchema, input, async (parsed) =>
          client.getAllOrdersNext(parsed.nextCursor, toRequestOptions(parsed))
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

export type { ApiResponse, ClientOptions };
