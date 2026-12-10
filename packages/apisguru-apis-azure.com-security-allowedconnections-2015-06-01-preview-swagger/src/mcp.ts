import { z } from "zod";
import {
  AllowedConnectionsClient,
  ApiError,
  type AllowedConnectionsList,
  type AllowedConnectionsResource,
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

/** Semantic MCP server exposing every operation of the allowed connections API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-security-allowedconnections-2015-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .regex(
    /^[0-9A-Fa-f]{8}-([0-9A-Fa-f]{4}-){3}[0-9A-Fa-f]{12}$/,
    "subscriptionId must be a GUID such as 3eeab341-f466-499c-a8be-85427e154bad"
  )
  .describe("Azure subscription ID.");
const ascLocationSchema = z
  .string()
  .min(1)
  .describe("The location where ASC stores the data of the subscription, retrieved from Get locations.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()_]+$/, "resourceGroupName must match ^[-\\w\\._\\(\\)]+$")
  .describe("The name of the resource group within the user's subscription (case insensitive).");
const connectionTypeSchema = z
  .enum(["Internal", "External"])
  .describe("The type of allowed connections (Internal, External).");

const listBySubscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const listByHomeRegionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, ascLocation: ascLocationSchema })
  .strict();

const getConnectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ascLocation: ascLocationSchema,
    connectionType: connectionTypeSchema,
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
export function createMcpTools(client: AllowedConnectionsClient): readonly McpTool[] {
  return [
    {
      name: "allowed_connections_list",
      description: "Gets the list of all possible traffic between resources for the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/allowedConnections",
      operationId: "AllowedConnections_List",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(
          listBySubscriptionSchema,
          input,
          async (parsed): Promise<AllowedConnectionsList> =>
            client.listAllowedConnections(parsed.subscriptionId)
        ),
    },
    {
      name: "allowed_connections_list_by_home_region",
      description:
        "Gets the list of all possible traffic between resources for the subscription and location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/allowedConnections",
      operationId: "AllowedConnections_ListByHomeRegion",
      inputSchema: listByHomeRegionSchema,
      handler: (input) =>
        run(
          listByHomeRegionSchema,
          input,
          async (parsed): Promise<AllowedConnectionsList> =>
            client.listAllowedConnectionsByHomeRegion(parsed.subscriptionId, parsed.ascLocation)
        ),
    },
    {
      name: "allowed_connections_get",
      description:
        "Gets the list of all possible traffic between resources for the subscription and location, based on connection type.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/allowedConnections/{connectionType}",
      operationId: "AllowedConnections_Get",
      inputSchema: getConnectionSchema,
      handler: (input) =>
        run(
          getConnectionSchema,
          input,
          async (parsed): Promise<AllowedConnectionsResource> =>
            client.getAllowedConnection(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.ascLocation,
              parsed.connectionType
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AllowedConnectionsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AllowedConnectionsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AllowedConnectionsClient());
