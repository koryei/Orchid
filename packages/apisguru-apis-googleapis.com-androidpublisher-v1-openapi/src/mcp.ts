import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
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

const SERVER_NAME = "apisguru-apis-googleapis.com-androidpublisher-v1-openapi";
const SERVER_VERSION = "0.0.1";

const pathSchema = {
  packageName: z
    .string()
    .min(1)
    .describe("Package name of the application, e.g. com.some.thing"),
  subscriptionId: z.string().min(1).describe("Purchased subscription id, e.g. monthly001"),
  token: z
    .string()
    .min(1)
    .describe("Token provided to the user's device when the subscription was purchased"),
};

const commonSchema = {
  alt: z.literal("json").optional().describe("Data format for the response"),
  fields: z.string().min(1).optional().describe("Partial response field selector"),
  key: z.string().min(1).optional().describe("Google API key for the calling project"),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Indent and line-break the response"),
  quotaUser: z
    .string()
    .min(1)
    .max(40)
    .optional()
    .describe("Opaque user identifier for quota purposes (max 40 chars)"),
  userIp: z.string().min(1).optional().describe("Deprecated; use quotaUser instead"),
};

const purchaseGetSchema = z
  .object({ ...pathSchema, ...commonSchema })
  .strict()
  .describe("Parameters of androidpublisher.purchases.get");

const purchaseCancelSchema = z
  .object({ ...pathSchema, ...commonSchema })
  .strict()
  .describe("Parameters of androidpublisher.purchases.cancel");

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{\"ok\":true}" }] };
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(
      new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "))
    );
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
      name: "purchases_get",
      description:
        "Check whether a user's subscription purchase is valid and return its expiry time (GET /{packageName}/subscriptions/{subscriptionId}/purchases/{token}).",
      method: "GET",
      path: "/{packageName}/subscriptions/{subscriptionId}/purchases/{token}",
      operationId: "androidpublisher.purchases.get",
      inputSchema: purchaseGetSchema,
      handler: (input) =>
        run(purchaseGetSchema, input, async (parsed): Promise<SubscriptionPurchase> =>
          client.getSubscriptionPurchase(parsed)
        ),
    },
    {
      name: "purchases_cancel",
      description:
        "Cancel a user's subscription purchase; it stays valid until its expiration time (POST /{packageName}/subscriptions/{subscriptionId}/purchases/{token}/cancel).",
      method: "POST",
      path: "/{packageName}/subscriptions/{subscriptionId}/purchases/{token}/cancel",
      operationId: "androidpublisher.purchases.cancel",
      inputSchema: purchaseCancelSchema,
      handler: (input) =>
        run(purchaseCancelSchema, input, async (parsed): Promise<void> =>
          client.cancelSubscriptionPurchase(parsed)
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
