import { z } from "zod";
import {
  API_VERSION,
  ApiError,
  OrchidClient,
  type SubscriptionUsage,
  type SubscriptionUsageListResult,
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

/** Semantic MCP server exposing every operation of the Azure SQL usages API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-usages-2015-05-01-preview-swagger";
const SERVER_VERSION = "2015-05-01-preview";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription ID that identifies an Azure subscription");

const locationNameSchema = z
  .string()
  .min(1)
  .describe("The name of the region where the resource is located, e.g. WestUS");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe(`The API version to use for the request (default ${API_VERSION})`);

const usageNameSchema = z
  .string()
  .min(1)
  .describe("Name of usage metric to return, e.g. ServerQuota");

const listByLocationInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    locationName: locationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const getInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    locationName: locationNameSchema,
    usageName: usageNameSchema,
    apiVersion: apiVersionSchema,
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
      name: "subscription_usages_list_by_location",
      description:
        "Gets all subscription usage metrics in a given location (GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/usages).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/usages",
      operationId: "SubscriptionUsages_ListByLocation",
      inputSchema: listByLocationInputSchema,
      handler: (input) =>
        run(
          listByLocationInputSchema,
          input,
          async (parsed): Promise<SubscriptionUsageListResult> =>
            client.listByLocation({
              subscriptionId: parsed.subscriptionId,
              locationName: parsed.locationName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "subscription_usages_get",
      description:
        "Gets a subscription usage metric (GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/usages/{usageName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/usages/{usageName}",
      operationId: "SubscriptionUsages_Get",
      inputSchema: getInputSchema,
      handler: (input) =>
        run(getInputSchema, input, async (parsed): Promise<SubscriptionUsage> =>
          client.get({
            subscriptionId: parsed.subscriptionId,
            locationName: parsed.locationName,
            usageName: parsed.usageName,
            apiVersion: parsed.apiVersion,
          })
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

export type { SubscriptionUsage, SubscriptionUsageListResult };
