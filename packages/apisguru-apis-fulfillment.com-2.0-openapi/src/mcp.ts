import { z } from "zod";
import {
  ApiError,
  FulfillmentClient,
  type ClientOptions,
  type RmaRequest,
  type OrderRequest,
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

/** Semantic MCP server exposing every operation of the Fulfillment.com API v2. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-fulfillment.com-2.0-openapi";
const SERVER_VERSION = "2.0";

const isoDateTime = z
  .string()
  .min(10)
  .max(40)
  .describe("ISO 8601 date-time, for example 2024-01-01T00:00:00Z");

const pageSchema = z.number().int().min(1).optional().describe("Page multiplier, defaults to 1");
const limitSchema = z
  .number()
  .int()
  .min(1)
  .max(200)
  .optional()
  .describe("Number of items to return, defaults to 80, maximum 200");
const idListSchema = z
  .array(z.number().int().min(1))
  .max(200)
  .optional()
  .describe("CSV serialized list of numeric identifiers");
const hydrateOrdersSchema = z
  .array(z.enum(["integrator", "lineItems", "trackingNumbers.carrier"]))
  .optional()
  .describe("Extra nodes to hydrate in the response");

const orderIdSchema = z
  .union([z.number().int().min(1), z.string().min(1).max(64)])
  .describe("FDC order id or merchant order id");

const consigneeNewSchema = z
  .object({
    address1: z.string().min(1),
    address2: z.string().optional(),
    addressLocality: z.string().min(1),
    addressRegion: z.string().min(1),
    companyName: z.string().optional(),
    country: z.string().min(1).describe("Two character ISO code preferred"),
    email: z.string().min(3).describe("Required for international shipments"),
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    phone: z.string().min(1).describe("Required for international shipments"),
    postalCode: z.string().optional(),
  })
  .strict();

const accessTokenSchema = z
  .discriminatedUnion("grant_type", [
    z
      .object({
        grant_type: z.literal("password"),
        client_id: z.string().min(1),
        client_secret: z.string().min(1),
        username: z.string().min(1),
        password: z.string().min(1),
        scope: z.literal("oms").optional(),
      })
      .strict(),
    z
      .object({
        grant_type: z.literal("refresh_token"),
        client_id: z.string().min(1),
        client_secret: z.string().min(1),
        refresh_token: z.string().min(1),
        scope: z.literal("oms").optional(),
      })
      .strict(),
  ])
  .describe("OAuth 2.0 password or refresh-token grant");

const accountingSchema = z
  .object({
    fromDate: isoDateTime,
    toDate: isoDateTime,
    hydrate: z.array(z.literal("items")).min(1),
    page: pageSchema,
    limit: limitSchema,
    warehouseIds: idListSchema,
    orderIds: idListSchema,
  })
  .strict();

const inventorySchema = z
  .object({
    page: pageSchema,
    limit: limitSchema,
    merchantIds: idListSchema,
    warehouseIds: idListSchema,
    externalSkuNames: z.array(z.string().min(1)).max(200).optional(),
  })
  .strict();

const ordersListSchema = z
  .object({
    fromDate: isoDateTime,
    toDate: isoDateTime,
    page: pageSchema,
    limit: limitSchema,
    merchantIds: idListSchema,
    warehouseIds: idListSchema,
    hydrate: hydrateOrdersSchema,
  })
  .strict();

const orderGetSchema = z
  .object({
    id: orderIdSchema,
    merchantId: z.number().int().min(1).optional(),
    hydrate: hydrateOrdersSchema,
  })
  .strict();

const orderCreateSchema = z
  .object({
    merchantOrderId: z.string().min(1),
    shippingMethod: z.string().min(1),
    recipient: consigneeNewSchema,
    items: z
      .array(
        z
          .object({
            sku: z.string().min(1),
            quantity: z.number().int().min(1),
            declaredValue: z.string().regex(/^[0-9.]+$/, "declaredValue must be a numeric string"),
          })
          .strict()
      )
      .min(1),
    integrator: z.string().optional(),
    merchantId: z.number().int().min(1).optional(),
    notes: z.string().optional(),
    warehouse: z.object({ id: z.number().int().min(1) }).strict().optional(),
  })
  .strict();

const orderIdOnlySchema = z.object({ id: orderIdSchema }).strict();

const orderShipSchema = z
  .object({
    id: orderIdSchema,
    trackingNumber: z.string().min(1),
    weightOverride: z.number().positive().optional(),
  })
  .strict();

const orderStatusSchema = z
  .object({
    id: orderIdSchema,
    reason: z.string().min(1),
    status: z.object({ code: z.string().regex(/^\d{6}$/, "code must be six digits") }).strict(),
  })
  .strict();

const returnsListSchema = z
  .object({
    fromDate: isoDateTime,
    toDate: isoDateTime,
    page: pageSchema,
    limit: limitSchema,
  })
  .strict();

const returnCreateSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            sku: z.string().min(1),
            quantityExpected: z.number().int().min(1),
          })
          .strict()
      )
      .min(1),
    recipient: consigneeNewSchema,
    rmaNumber: z.string().min(1),
    merchantOrderId: z.string().optional(),
  })
  .strict();

const trackSchema = z.object({ trackingNumber: z.string().min(1).max(120) }).strict();

const emptySchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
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
export function createMcpTools(client: FulfillmentClient): readonly McpTool[] {
  return [
    {
      name: "generate_access_token",
      description:
        "Exchange FDC client credentials plus a username/password or a refresh token for a bearer access token; the client keeps the new token for subsequent calls (POST /oauth/access_token).",
      method: "POST",
      path: "/oauth/access_token",
      operationId: "post-oauth-access_token",
      inputSchema: accessTokenSchema,
      handler: (input) =>
        run(accessTokenSchema, input, async (parsed) =>
          client.createAccessToken(
            parsed.grant_type === "password"
              ? {
                  grant_type: "password",
                  client_id: parsed.client_id,
                  client_secret: parsed.client_secret,
                  username: parsed.username,
                  password: parsed.password,
                  ...(parsed.scope ? { scope: parsed.scope } : {}),
                }
              : {
                  grant_type: "refresh_token",
                  client_id: parsed.client_id,
                  client_secret: parsed.client_secret,
                  refresh_token: parsed.refresh_token,
                  ...(parsed.scope ? { scope: parsed.scope } : {}),
                }
          )
        ),
    },
    {
      name: "list_accounting",
      description:
        "List order accounting records between two dates, optionally hydrating the accounted items and filtering by warehouse or order ids (GET /accounting).",
      method: "GET",
      path: "/accounting",
      operationId: "get-accounting",
      inputSchema: accountingSchema,
      handler: (input) =>
        run(accountingSchema, input, async (parsed) =>
          client.listAccounting({
            fromDate: parsed.fromDate,
            toDate: parsed.toDate,
            hydrate: parsed.hydrate,
            ...(parsed.page !== undefined ? { page: parsed.page } : {}),
            ...(parsed.limit !== undefined ? { limit: parsed.limit } : {}),
            ...(parsed.warehouseIds ? { warehouseIds: parsed.warehouseIds } : {}),
            ...(parsed.orderIds ? { orderIds: parsed.orderIds } : {}),
          })
        ),
    },
    {
      name: "list_inventory",
      description:
        "List item inventory with available-to-promise quantities for one or more merchants, warehouses or SKU reference names (GET /inventory).",
      method: "GET",
      path: "/inventory",
      operationId: "get-inventory",
      inputSchema: inventorySchema,
      handler: (input) =>
        run(inventorySchema, input, async (parsed) =>
          client.listInventory({
            ...(parsed.page !== undefined ? { page: parsed.page } : {}),
            ...(parsed.limit !== undefined ? { limit: parsed.limit } : {}),
            ...(parsed.merchantIds ? { merchantIds: parsed.merchantIds } : {}),
            ...(parsed.warehouseIds ? { warehouseIds: parsed.warehouseIds } : {}),
            ...(parsed.externalSkuNames ? { externalSkuNames: parsed.externalSkuNames } : {}),
          })
        ),
    },
    {
      name: "list_orders",
      description:
        "Retrieve many orders recorded between two dates, optionally hydrated with integrator, line items and carrier tracking data (GET /orders).",
      method: "GET",
      path: "/orders",
      operationId: "get-orders",
      inputSchema: ordersListSchema,
      handler: (input) =>
        run(ordersListSchema, input, async (parsed) =>
          client.listOrders({
            fromDate: parsed.fromDate,
            toDate: parsed.toDate,
            ...(parsed.page !== undefined ? { page: parsed.page } : {}),
            ...(parsed.limit !== undefined ? { limit: parsed.limit } : {}),
            ...(parsed.merchantIds ? { merchantIds: parsed.merchantIds } : {}),
            ...(parsed.warehouseIds ? { warehouseIds: parsed.warehouseIds } : {}),
            ...(parsed.hydrate ? { hydrate: parsed.hydrate } : {}),
          })
        ),
    },
    {
      name: "create_order",
      description:
        "Create a new fulfillment order with recipient, shipping method and line items; returns the recorded order with its FDC id (POST /orders).",
      method: "POST",
      path: "/orders",
      operationId: "post-orders",
      inputSchema: orderCreateSchema,
      handler: (input) =>
        run(orderCreateSchema, input, async (parsed) =>
          client.createOrder(parsed as OrderRequest)
        ),
    },
    {
      name: "cancel_order",
      description:
        "Request the cancellation of an order before it ships; dispatched orders cannot be canceled (DELETE /orders/{id}).",
      method: "DELETE",
      path: "/orders/{id}",
      operationId: "delete-orders-id",
      inputSchema: orderIdOnlySchema,
      handler: (input) =>
        run(orderIdOnlySchema, input, async (parsed) => client.cancelOrder(parsed.id)),
    },
    {
      name: "get_order",
      description:
        "Read one order by FDC id or merchant order id, optionally hydrating extra nodes (GET /orders/{id}).",
      method: "GET",
      path: "/orders/{id}",
      operationId: "getOrder",
      inputSchema: orderGetSchema,
      handler: (input) =>
        run(orderGetSchema, input, async (parsed) =>
          client.getOrder(parsed.id, {
            ...(parsed.merchantId !== undefined ? { merchantId: parsed.merchantId } : {}),
            ...(parsed.hydrate ? { hydrate: parsed.hydrate } : {}),
          })
        ),
    },
    {
      name: "ship_order",
      description:
        "Attach a tracking number and optional weight override to an order; reserved for FDC shipping partners (PUT /orders/{id}/ship).",
      method: "PUT",
      path: "/orders/{id}/ship",
      operationId: "put-orders-id-ship",
      inputSchema: orderShipSchema,
      handler: (input) =>
        run(orderShipSchema, input, async (parsed) =>
          client.shipOrder(
            parsed.id,
            {
              trackingNumber: parsed.trackingNumber,
              ...(parsed.weightOverride !== undefined
                ? { weightOverride: parsed.weightOverride }
                : {}),
            }
          )
        ),
    },
    {
      name: "update_order_status",
      description:
        "Append a status event with a six digit status code and a human readable reason; reserved for FDC shipping partners (PUT /orders/{id}/status).",
      method: "PUT",
      path: "/orders/{id}/status",
      operationId: "put-orders-id-status",
      inputSchema: orderStatusSchema,
      handler: (input) =>
        run(orderStatusSchema, input, async (parsed) =>
          client.updateOrderStatus(parsed.id, { reason: parsed.reason, status: parsed.status })
        ),
    },
    {
      name: "list_returns",
      description:
        "Retrieve summary return activity between two dates, including RMA numbers and restocked quantities (GET /returns).",
      method: "GET",
      path: "/returns",
      operationId: "get-returns",
      inputSchema: returnsListSchema,
      handler: (input) =>
        run(returnsListSchema, input, async (parsed) =>
          client.listReturns({
            fromDate: parsed.fromDate,
            toDate: parsed.toDate,
            ...(parsed.page !== undefined ? { page: parsed.page } : {}),
            ...(parsed.limit !== undefined ? { limit: parsed.limit } : {}),
          })
        ),
    },
    {
      name: "create_return",
      description:
        "Inform FDC of an expected return with a recipient, RMA number and the expected item quantities (PUT /returns).",
      method: "PUT",
      path: "/returns",
      operationId: "put-returns",
      inputSchema: returnCreateSchema,
      handler: (input) =>
        run(returnCreateSchema, input, async (parsed) => client.createReturn(parsed as RmaRequest)),
    },
    {
      name: "track_package",
      description:
        "Get carrier independent tracking events for a package by its human readable tracking number (GET /track).",
      method: "GET",
      path: "/track",
      operationId: "get-track",
      inputSchema: trackSchema,
      handler: (input) =>
        run(trackSchema, input, async (parsed) => client.trackPackage(parsed.trackingNumber)),
    },
    {
      name: "get_current_user",
      description:
        "Read the profile of the access token owner, useful to confirm the validity of a token (GET /users/me).",
      method: "GET",
      path: "/users/me",
      operationId: "get-users-me",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getCurrentUser()),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: FulfillmentClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new FulfillmentClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new FulfillmentClient());

export type { ClientOptions };
