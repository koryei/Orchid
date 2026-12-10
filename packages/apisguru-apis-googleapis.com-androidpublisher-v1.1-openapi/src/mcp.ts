import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type InappPurchase,
  type SubscriptionPurchase,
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

/** Semantic MCP server exposing every operation of the Google Play Developer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-androidpublisher-v1.1-openapi";
const SERVER_VERSION = "1.1.0";

const commonQuery = {
  alt: z.literal("json").optional().describe("Data format for the response"),
  fields: z.string().optional().describe("Selector specifying which fields to include"),
  key: z.string().min(1).optional().describe("API key for the Google project"),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation"),
  quotaUser: z
    .string()
    .max(40)
    .optional()
    .describe("Opaque string identifying a user for quota purposes"),
  userIp: z.string().optional().describe("Deprecated legacy IP identifier"),
};

const tokenPath = {
  packageName: z.string().min(1).describe("Android application package name, e.g. com.some.thing"),
  token: z.string().min(1).describe("Purchase token issued to the user's device"),
};

const inappPurchaseSchema = z
  .object({
    ...tokenPath,
    productId: z.string().min(1).describe("In-app product SKU, e.g. com.some.thing.inapp1"),
    ...commonQuery,
  })
  .strict();

const subscriptionPurchaseSchema = z
  .object({
    ...tokenPath,
    subscriptionId: z.string().min(1).describe("Purchased subscription ID, e.g. monthly001"),
    ...commonQuery,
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "inapppurchases_get",
      description:
        "Checks the purchase and consumption status of an in-app item: GET /{packageName}/inapp/{productId}/purchases/{token}.",
      method: "GET",
      path: "/{packageName}/inapp/{productId}/purchases/{token}",
      operationId: "androidpublisher.inapppurchases.get",
      inputSchema: inappPurchaseSchema,
      handler: (input) =>
        run(
          inappPurchaseSchema,
          input,
          async (parsed): Promise<InappPurchase> => client.getInappPurchase(parsed)
        ),
    },
    {
      name: "purchases_get",
      description:
        "Checks whether a subscription purchase is valid and returns its expiry time: GET /{packageName}/subscriptions/{subscriptionId}/purchases/{token}.",
      method: "GET",
      path: "/{packageName}/subscriptions/{subscriptionId}/purchases/{token}",
      operationId: "androidpublisher.purchases.get",
      inputSchema: subscriptionPurchaseSchema,
      handler: (input) =>
        run(
          subscriptionPurchaseSchema,
          input,
          async (parsed): Promise<SubscriptionPurchase> => client.getSubscriptionPurchase(parsed)
        ),
    },
    {
      name: "purchases_cancel",
      description:
        "Cancels a user's subscription purchase, which stays valid until expiry: POST /{packageName}/subscriptions/{subscriptionId}/purchases/{token}/cancel.",
      method: "POST",
      path: "/{packageName}/subscriptions/{subscriptionId}/purchases/{token}/cancel",
      operationId: "androidpublisher.purchases.cancel",
      inputSchema: subscriptionPurchaseSchema,
      handler: (input) =>
        run(subscriptionPurchaseSchema, input, async (parsed): Promise<string> => {
          await client.cancelSubscriptionPurchase(parsed);
          return "cancelled";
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
