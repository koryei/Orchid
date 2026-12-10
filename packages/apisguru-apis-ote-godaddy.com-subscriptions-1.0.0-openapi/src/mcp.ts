import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ProductGroup,
  type RequestOptions,
  type Subscription,
  type SubscriptionList,
  type SubscriptionUpdate,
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

/** Semantic MCP server exposing every operation of the GoDaddy Subscriptions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ote-godaddy.com-subscriptions-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const shopperId = z
  .string()
  .min(1)
  .optional()
  .describe("Shopper ID to act on when not using JWT authentication");
const marketId = z
  .string()
  .min(1)
  .optional()
  .describe("Market identifier used to format the response, e.g. en-US");
const subscriptionId = z.string().min(1).describe("Unique identifier of the Subscription");

const listSchema = z
  .object({
    shopperId,
    marketId,
    productGroupKeys: z
      .array(z.string().min(1))
      .optional()
      .describe("Only return Subscriptions with the specified product groups"),
    includes: z
      .array(z.enum(["addons", "relations"]))
      .optional()
      .describe("Optional details to be included in the response"),
    offset: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Number of Subscriptions to skip (must be a multiple of the limit)"),
    limit: z
      .number()
      .int()
      .min(1)
      .max(2000)
      .optional()
      .describe("Number of Subscriptions to retrieve in this page"),
    sort: z
      .enum(["expiresAt", "-expiresAt"])
      .optional()
      .describe("Property used to sort results, '-' indicates descending"),
  })
  .strict();

const productGroupsSchema = z.object({ shopperId, marketId }).strict();

const getSchema = z.object({ subscriptionId, shopperId, marketId }).strict();

const cancelSchema = z.object({ subscriptionId, shopperId }).strict();

const updateSchema = z
  .object({
    subscriptionId,
    paymentProfileId: z
      .number()
      .int()
      .optional()
      .describe("Unique identifier of the payment profile used for automatic renewal"),
    renewAuto: z.boolean().optional().describe("Whether the Subscription renews automatically"),
  })
  .strict();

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

function requestOptions(parsed: { shopperId?: string; marketId?: string }): RequestOptions {
  return { shopperId: parsed.shopperId, marketId: parsed.marketId };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_subscriptions",
      description:
        "Retrieve a paged list of Subscriptions for the specified Shopper (GET /v1/subscriptions).",
      method: "GET",
      path: "/v1/subscriptions",
      operationId: "list",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<SubscriptionList> =>
          client.list(parsed, requestOptions(parsed))
        ),
    },
    {
      name: "list_product_groups",
      description:
        "Retrieve the product groups the Shopper owns Subscriptions in (GET /v1/subscriptions/productGroups).",
      method: "GET",
      path: "/v1/subscriptions/productGroups",
      operationId: "productGroups",
      inputSchema: productGroupsSchema,
      handler: (input) =>
        run(productGroupsSchema, input, async (parsed): Promise<ProductGroup[]> =>
          client.productGroups(parsed, requestOptions(parsed))
        ),
    },
    {
      name: "get_subscription",
      description:
        "Retrieve details for one Subscription (GET /v1/subscriptions/{subscriptionId}).",
      method: "GET",
      path: "/v1/subscriptions/{subscriptionId}",
      operationId: "get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<Subscription> =>
          client.get(parsed.subscriptionId, requestOptions(parsed))
        ),
    },
    {
      name: "cancel_subscription",
      description:
        "Cancel the specified Subscription (DELETE /v1/subscriptions/{subscriptionId}).",
      method: "DELETE",
      path: "/v1/subscriptions/{subscriptionId}",
      operationId: "cancel",
      inputSchema: cancelSchema,
      handler: (input) =>
        run(cancelSchema, input, async (parsed): Promise<{ cancelled: string }> => {
          await client.cancel(parsed.subscriptionId, { shopperId: parsed.shopperId });
          return { cancelled: parsed.subscriptionId };
        }),
    },
    {
      name: "update_subscription",
      description:
        "Update renewal settings of a Subscription (PATCH /v1/subscriptions/{subscriptionId}).",
      method: "PATCH",
      path: "/v1/subscriptions/{subscriptionId}",
      operationId: "update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<{ updated: string }> => {
          const body: SubscriptionUpdate = {};
          if (parsed.paymentProfileId !== undefined) {
            (body as { paymentProfileId?: number }).paymentProfileId = parsed.paymentProfileId;
          }
          if (parsed.renewAuto !== undefined) {
            (body as { renewAuto?: boolean }).renewAuto = parsed.renewAuto;
          }
          await client.update(parsed.subscriptionId, body);
          return { updated: parsed.subscriptionId };
        }),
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
