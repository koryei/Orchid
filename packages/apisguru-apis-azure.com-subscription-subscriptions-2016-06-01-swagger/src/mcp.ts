import { z } from "zod";
import {
  ApiError,
  SubscriptionClient,
  type LocationListResult,
  type Subscription,
  type SubscriptionListResult,
  type TenantListResult,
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

/** Semantic MCP server exposing every operation of the Azure Subscription API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-subscription-subscriptions-2016-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription.");

const listSubscriptionsSchema = z.object({}).strict();

const getSubscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const listLocationsSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const listTenantsSchema = z.object({}).strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SubscriptionClient): readonly McpTool[] {
  return [
    {
      name: "subscriptions_list",
      description: "Gets all subscriptions for a tenant.",
      method: "GET",
      path: "/subscriptions",
      operationId: "Subscriptions_List",
      inputSchema: listSubscriptionsSchema,
      handler: (input) =>
        run(
          listSubscriptionsSchema,
          input,
          async (): Promise<SubscriptionListResult> => client.listSubscriptions()
        ),
    },
    {
      name: "subscriptions_get",
      description: "Gets details about a specified subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}",
      operationId: "Subscriptions_Get",
      inputSchema: getSubscriptionSchema,
      handler: (input) =>
        run(
          getSubscriptionSchema,
          input,
          async (parsed): Promise<Subscription> => client.getSubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "subscriptions_list_locations",
      description: "Gets all available geo-locations for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/locations",
      operationId: "Subscriptions_ListLocations",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(
          listLocationsSchema,
          input,
          async (parsed): Promise<LocationListResult> => client.listLocations(parsed.subscriptionId)
        ),
    },
    {
      name: "tenants_list",
      description: "Gets the tenants for your account.",
      method: "GET",
      path: "/tenants",
      operationId: "Tenants_List",
      inputSchema: listTenantsSchema,
      handler: (input) =>
        run(listTenantsSchema, input, async (): Promise<TenantListResult> => client.listTenants()),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SubscriptionClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SubscriptionClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SubscriptionClient());
