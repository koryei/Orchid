import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type LocationListResult,
  type OperationListResult,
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

/** Semantic MCP server exposing every operation of the Azure SubscriptionClient API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-subscriptions-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(-preview)?$/)
  .optional()
  .describe("The API version to use for the operation (defaults to 2018-06-01)");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The ID of the target subscription");

const tenantOnlySchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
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
      name: "operations_list",
      description: "Lists all of the available Microsoft.Resources REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Resources/operations",
      operationId: "Operations_List",
      inputSchema: tenantOnlySchema,
      handler: (input) =>
        run(tenantOnlySchema, input, async (parsed): Promise<OperationListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "subscriptions_list",
      description: "Gets all subscriptions for a tenant.",
      method: "GET",
      path: "/subscriptions",
      operationId: "Subscriptions_List",
      inputSchema: tenantOnlySchema,
      handler: (input) =>
        run(tenantOnlySchema, input, async (parsed): Promise<SubscriptionListResult> =>
          client.listSubscriptions({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "subscriptions_get",
      description: "Gets details about a specified subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}",
      operationId: "Subscriptions_Get",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<Subscription> =>
          client.getSubscription(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "subscriptions_list_locations",
      description:
        "This operation provides all the locations that are available for resource providers; however, each resource provider may support a subset of this list.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/locations",
      operationId: "Subscriptions_ListLocations",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<LocationListResult> =>
          client.listLocations(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "tenants_list",
      description: "Gets the tenants for your account.",
      method: "GET",
      path: "/tenants",
      operationId: "Tenants_List",
      inputSchema: tenantOnlySchema,
      handler: (input) =>
        run(tenantOnlySchema, input, async (parsed): Promise<TenantListResult> =>
          client.listTenants({ apiVersion: parsed.apiVersion })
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
