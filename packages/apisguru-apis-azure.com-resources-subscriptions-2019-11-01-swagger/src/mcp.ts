import { z } from "zod";
import { ApiError, OrchidClient, type CallOptions, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the SubscriptionClient API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-subscriptions-2019-11-01-swagger";
const SERVER_VERSION = "2019-11-01";

const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("API version override sent as the api-version query parameter (default 2019-11-01)");

const subscriptionIdField = z
  .string()
  .min(1)
  .describe("The ID of the target subscription, e.g. 291bba3f-e0a5-47bc-a099-3bdcb2a50a05");

const listSchema = z.object({ apiVersion: apiVersionField }).strict();

const subscriptionIdSchema = z
  .object({ subscriptionId: subscriptionIdField, apiVersion: apiVersionField })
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

function callOptions(parsed: { apiVersion?: string | undefined }): CallOptions {
  return parsed.apiVersion === undefined ? {} : { apiVersion: parsed.apiVersion };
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
      description:
        "List all of the available Microsoft.Resources REST API operations from GET /providers/Microsoft.Resources/operations.",
      method: "GET",
      path: "/providers/Microsoft.Resources/operations",
      operationId: "Operations_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) => client.operationsList(callOptions(parsed))),
    },
    {
      name: "subscriptions_list",
      description: "Get all subscriptions for a tenant from GET /subscriptions.",
      method: "GET",
      path: "/subscriptions",
      operationId: "Subscriptions_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) => client.subscriptionsList(callOptions(parsed))),
    },
    {
      name: "subscriptions_get",
      description: "Get details about a specified subscription from GET /subscriptions/{subscriptionId}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}",
      operationId: "Subscriptions_Get",
      inputSchema: subscriptionIdSchema,
      handler: (input) =>
        run(subscriptionIdSchema, input, async (parsed) =>
          client.subscriptionsGet({ subscriptionId: parsed.subscriptionId, ...callOptions(parsed) })
        ),
    },
    {
      name: "subscriptions_list_locations",
      description:
        "Get all available geo-locations for a subscription from GET /subscriptions/{subscriptionId}/locations.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/locations",
      operationId: "Subscriptions_ListLocations",
      inputSchema: subscriptionIdSchema,
      handler: (input) =>
        run(subscriptionIdSchema, input, async (parsed) =>
          client.subscriptionsListLocations({ subscriptionId: parsed.subscriptionId, ...callOptions(parsed) })
        ),
    },
    {
      name: "tenants_list",
      description: "Get the tenants for your account from GET /tenants.",
      method: "GET",
      path: "/tenants",
      operationId: "Tenants_List",
      inputSchema: listSchema,
      handler: (input) => run(listSchema, input, async (parsed) => client.tenantsList(callOptions(parsed))),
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
