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

/** Typed descriptor of one MCP tool as advertised by `listTools`. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Azure Subscription Client API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-subscriptions-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("Override the api-version query parameter, e.g. 2019-06-01");

const subscriptionIdField = z
  .string()
  .min(1)
  .describe("The ID of the target subscription, e.g. 291bba3f-e0a5-47bc-a099-3bdcb2a50a05");

const operationsListSchema = z.object({ apiVersion: apiVersionField }).strict();

const subscriptionsListSchema = z.object({ apiVersion: apiVersionField }).strict();

const subscriptionsGetSchema = z
  .object({ subscriptionId: subscriptionIdField, apiVersion: apiVersionField })
  .strict();

const subscriptionsListLocationsSchema = z
  .object({ subscriptionId: subscriptionIdField, apiVersion: apiVersionField })
  .strict();

const tenantsListSchema = z.object({ apiVersion: apiVersionField }).strict();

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
      name: "operations_list",
      description:
        "Lists all of the available Microsoft.Resources REST API operations from GET /providers/Microsoft.Resources/operations.",
      method: "GET",
      path: "/providers/Microsoft.Resources/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "subscriptions_list",
      description: "Gets all subscriptions for a tenant from GET /subscriptions.",
      method: "GET",
      path: "/subscriptions",
      operationId: "Subscriptions_List",
      inputSchema: subscriptionsListSchema,
      handler: (input) =>
        run(subscriptionsListSchema, input, async (parsed): Promise<SubscriptionListResult> =>
          client.subscriptionsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "subscriptions_get",
      description: "Gets details about a specified subscription from GET /subscriptions/{subscriptionId}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}",
      operationId: "Subscriptions_Get",
      inputSchema: subscriptionsGetSchema,
      handler: (input) =>
        run(subscriptionsGetSchema, input, async (parsed): Promise<Subscription> =>
          client.subscriptionsGet(
            { subscriptionId: parsed.subscriptionId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "subscriptions_list_locations",
      description:
        "Gets all available geo-locations for a subscription from GET /subscriptions/{subscriptionId}/locations.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/locations",
      operationId: "Subscriptions_ListLocations",
      inputSchema: subscriptionsListLocationsSchema,
      handler: (input) =>
        run(subscriptionsListLocationsSchema, input, async (parsed): Promise<LocationListResult> =>
          client.subscriptionsListLocations(
            { subscriptionId: parsed.subscriptionId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "tenants_list",
      description: "Gets the tenants for your account from GET /tenants.",
      method: "GET",
      path: "/tenants",
      operationId: "Tenants_List",
      inputSchema: tenantsListSchema,
      handler: (input) =>
        run(tenantsListSchema, input, async (parsed): Promise<TenantListResult> =>
          client.tenantsList({ apiVersion: parsed.apiVersion })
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
