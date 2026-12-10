import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Order,
  type OrderList,
  type OrderSort,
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

/** Semantic MCP server exposing every operation of the Orders API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ote-godaddy.com-orders-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const shopperIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Shopper ID to be operated on, if different from the JWT (header X-Shopper-Id)");

const marketIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Unique identifier of the market in which the request happens (header X-Market-Id, default en-US)");

const sortSchema = z
  .enum(["createdAt", "-createdAt", "orderId", "-orderId", "pricing.total", "-pricing.total"])
  .optional()
  .describe("Property used to sort results; a leading '-' indicates descending order (default -createdAt)");

const listInputSchema = z
  .object({
    periodStart: z.string().min(1).optional().describe("Start of range indicating what time-frame should be returned, inclusive"),
    periodEnd: z.string().min(1).optional().describe("End of range indicating what time-frame should be returned, inclusive"),
    domain: z.string().min(1).optional().describe("Domain name to use as the filter of results"),
    productGroupId: z.number().int().optional().describe("Product group id to use as the filter of results"),
    paymentProfileId: z.number().int().optional().describe("Payment profile id to use as the filter of results"),
    parentOrderId: z.string().min(1).optional().describe("Parent order id to use as the filter of results"),
    offset: z.number().int().min(0).optional().describe("Number of results to skip for pagination (default 0)"),
    limit: z.number().int().min(1).max(10_000).optional().describe("Maximum number of items to return (default 25)"),
    sort: sortSchema,
    shopperId: shopperIdSchema,
    marketId: marketIdSchema,
  })
  .strict();

const getInputSchema = z
  .object({
    orderId: z.string().min(1).describe("Order id whose details are to be retrieved"),
    shopperId: shopperIdSchema,
    marketId: marketIdSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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
        "Retrieve a list of orders for the authenticated shopper, filtered by time-frame, domain, product group, payment profile or parent order and paginated with offset/limit (GET /v1/orders).",
      method: "GET",
      path: "/v1/orders",
      operationId: "list",
      inputSchema: listInputSchema,
      handler: (input) =>
        run(listInputSchema, input, async (parsed): Promise<OrderList> =>
          client.listOrders({
            periodStart: parsed.periodStart,
            periodEnd: parsed.periodEnd,
            domain: parsed.domain,
            productGroupId: parsed.productGroupId,
            paymentProfileId: parsed.paymentProfileId,
            parentOrderId: parsed.parentOrderId,
            offset: parsed.offset,
            limit: parsed.limit,
            sort: parsed.sort as OrderSort | undefined,
            shopperId: parsed.shopperId,
            marketId: parsed.marketId,
          })
        ),
    },
    {
      name: "get_order",
      description:
        "Retrieve full details (pricing, billing contact, payments and line items) for a single order by its id (GET /v1/orders/{orderId}).",
      method: "GET",
      path: "/v1/orders/{orderId}",
      operationId: "get",
      inputSchema: getInputSchema,
      handler: (input) =>
        run(getInputSchema, input, async (parsed): Promise<Order> =>
          client.getOrder(
            parsed.orderId,
            { shopperId: parsed.shopperId, marketId: parsed.marketId }
          )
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

export type { Order, OrderList };
