import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JsonValue,
  type PathParams,
  type QueryParams,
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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Marketplace Protocol API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vtex.local-marketplace-protocol-1.0-openapi";
const SERVER_VERSION = "0.0.1";

const jsonValue: z.ZodTypeAny = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonValue), z.record(jsonValue)])
);

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

/** One OpenAPI operation wired into the MCP catalogue. */
interface Operation {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly pathParams: readonly string[];
}

const OPERATIONS: readonly Operation[] = [
  {
    name: "fulfillment_simulation_external_marketplace",
    description:
      "Simulate fulfillment of a cart for an external marketplace: returns updated price, inventory and shipping data for the requested items. (External Marketplace)",
    method: "POST",
    path: "/api/checkout/pub/orderForms/simulation",
    operationId: "fulfillment-simulation-external-marketplace",
    pathParams: [],
  },
  {
    name: "send_category_mapping_vtex_mapper",
    description:
      "Send the marketplace category tree to VTEX Mapper for the connector identified by `id`, associating marketplace categories with the VTEX category tree. (External Marketplace)",
    method: "POST",
    path: "/portal.vtexcommercestable.com.br/api/mkp-category-mapper/categories/marketplace/{id}",
    operationId: "send-category-mapping-vtex-mapper",
    pathParams: ["id"],
  },
  {
    name: "vtex_mapper_registration",
    description:
      "Register an external marketplace integration in VTEX Mapper with its category tree and mapping endpoints. (External Marketplace)",
    method: "POST",
    path: "/portal.vtexcommercestable.com.br/api/mkp-category-mapper/connector/register",
    operationId: "vtex-mapper-registration",
    pathParams: [],
  },
  {
    name: "enqueue_new_order",
    description:
      "Integrate an external channel's order into VTEX for the account named in the path, returning the enqueue result for the order flow. (External Marketplace)",
    method: "POST",
    path: "/{accountName}.vtexcommercestable.com.br/api/order-integration/orders",
    operationId: "EnqueueNewOrder",
    pathParams: ["accountName"],
  },
  {
    name: "update_order_status",
    description:
      "Update the integration status of an order already enqueued in VTEX for the account named in the path. (External Marketplace)",
    method: "PUT",
    path: "/{accountName}.vtexcommercestable.com.br/api/order-integration/orders/status",
    operationId: "UpdateOrderStatus",
    pathParams: ["accountName"],
  },
  {
    name: "place_fulfillment_order",
    description:
      "Create a fulfillment order on the seller side for a sale that already happened in the marketplace, using the account and environment from the path. (External Marketplace)",
    method: "POST",
    path: "/{accountName}.{environment}.com.br/api/fulfillment/pvt/orders",
    operationId: "PlaceFulfillmentOrder",
    pathParams: ["accountName", "environment"],
  },
  {
    name: "authorize_dispatch_for_fulfillment_order",
    description:
      "Authorize dispatch of an already created fulfillment order identified by `orderId` (`{affiliateId}-{marketplaceOrderId}`). (External Marketplace)",
    method: "POST",
    path: "/{accountName}.{environment}.com.br/api/fulfillment/pvt/orders/{orderId}/fulfill",
    operationId: "AuthorizeDispatchForFulfillmentOrder",
    pathParams: ["accountName", "environment", "orderId"],
  },
  {
    name: "fulfillment_simulation_external_seller",
    description:
      "Fulfillment simulation called by VTEX on an external seller's registered fulfillment endpoint, returning price, stock and SLA data for the requested SKUs. (External Seller)",
    method: "POST",
    path: "/{fulfillmentEndpoint}/pvt/orderForms/simulation",
    operationId: "fulfillment-simulation",
    pathParams: ["fulfillmentEndpoint"],
  },
  {
    name: "order_placement",
    description:
      "Receive a newly placed order from the marketplace on the external seller's fulfillment endpoint so the seller can create it in its own store. (External Seller)",
    method: "POST",
    path: "/{fulfillmentEndpoint}/pvt/orders",
    operationId: "order-placement",
    pathParams: ["fulfillmentEndpoint"],
  },
  {
    name: "marketplace_order_cancellation",
    description:
      "Evaluate, confirm or refuse a marketplace order cancellation for the given `orderId`, returning the receipt of the request. (External Seller)",
    method: "POST",
    path: "/{fulfillmentEndpoint}/pvt/orders/{orderId}/cancel",
    operationId: "mkp-order-cancellation",
    pathParams: ["fulfillmentEndpoint", "orderId"],
  },
  {
    name: "authorize_fulfillment",
    description:
      "Notify the seller that payment is approved and fulfillment may start for the given `sellerOrderId`. (External Seller)",
    method: "POST",
    path: "/{fulfillmentEndpoint}/pvt/orders/{sellerOrderId}/fulfill",
    operationId: "authorize-fulfillment",
    pathParams: ["fulfillmentEndpoint", "sellerOrderId"],
  },
  {
    name: "cancel_order_in_marketplace",
    description:
      "Cancel an order in the VTEX marketplace from the seller side, providing the cancellation reason. (External Seller)",
    method: "POST",
    path: "/{marketplaceServicesEndpoint}/pvt/orders/{marketplaceOrderId}/cancel",
    operationId: "cancel-order-in-marketplace",
    pathParams: ["marketplaceServicesEndpoint", "marketplaceOrderId"],
  },
  {
    name: "send_invoice",
    description:
      "Send invoice information for an order to the marketplace, for regular orders (`Output`) or returns (`Input`). (External Seller)",
    method: "POST",
    path: "/{marketplaceServicesEndpoint}/pvt/orders/{marketplaceOrderId}/invoice",
    operationId: "send-invoice",
    pathParams: ["marketplaceServicesEndpoint", "marketplaceOrderId"],
  },
  {
    name: "send_tracking_information",
    description:
      "Add tracking information to an invoice that was already sent for the given order. (External Seller)",
    method: "POST",
    path: "/{marketplaceServicesEndpoint}/pvt/orders/{marketplaceOrderId}/invoice/{invoiceNumber}",
    operationId: "send-tracking-information",
    pathParams: ["marketplaceServicesEndpoint", "marketplaceOrderId", "invoiceNumber"],
  },
  {
    name: "update_tracking_status",
    description:
      "Update the tracking status of an order's invoice, including the delivered flag and the tracking events. (External Seller)",
    method: "POST",
    path: "/{marketplaceServicesEndpoint}/pvt/orders/{marketplaceOrderId}/invoice/{invoiceNumber}/tracking",
    operationId: "update-tracking-status",
    pathParams: ["marketplaceServicesEndpoint", "marketplaceOrderId", "invoiceNumber"],
  },
];

function buildSchema(pathParams: readonly string[]): z.ZodObject<z.ZodRawShape> {
  const shape: Record<string, z.ZodTypeAny> = {
    body: jsonValue.optional().describe("JSON request body sent to the operation"),
    query: z
      .record(queryValueSchema)
      .optional()
      .describe("Query string parameters, e.g. { sc: 1, affiliateId: 'MKP' }"),
    headers: z.record(z.string()).optional().describe("Additional request headers for this call"),
  };
  for (const name of pathParams) {
    shape[name] = z.string().min(1).describe(`Value for the {${name}} path parameter`);
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

function buildTool(client: OrchidClient, op: Operation): McpTool {
  const inputSchema = buildSchema(op.pathParams);
  return {
    name: op.name,
    description: op.description,
    method: op.method,
    path: op.path,
    operationId: op.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const data = parsed.data as Record<string, unknown>;
      const pathParams: PathParams = {};
      for (const name of op.pathParams) {
        const value = data[name];
        if (typeof value === "string") {
          pathParams[name] = value;
        }
      }
      try {
        const response = await client.request({
          method: op.method,
          path: op.path,
          pathParams,
          query: data.query as QueryParams | undefined,
          body: data.body as JsonValue | undefined,
          headers: data.headers as Record<string, string> | undefined,
        });
        return textResult(response);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((op) => buildTool(client, op));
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
