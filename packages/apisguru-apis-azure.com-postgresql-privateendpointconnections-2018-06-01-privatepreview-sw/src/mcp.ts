import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PrivateEndpointConnection,
  type PrivateEndpointConnectionListResult,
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

/** Semantic MCP server exposing every operation of the API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-postgresql-privateendpointconnections-2018-06-01-privatepreview-sw";
const SERVER_VERSION = "0.0.1";

const LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/privateEndpointConnections";
const ITEM_PATH = `${LIST_PATH}/{privateEndpointConnectionName}`;

const subscriptionIdSchema = z.string().min(1).describe("The subscription ID that identifies an Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const serverNameSchema = z.string().min(1).describe("The name of the PostgreSQL server.");
const connectionNameSchema = z.string().min(1).describe("The name of the private endpoint connection.");

const serverSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
  })
  .strict();

const connectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    privateEndpointConnectionName: connectionNameSchema,
  })
  .strict();

const connectionBodySchema = z
  .object({
    properties: z
      .object({
        privateEndpoint: z
          .object({ id: z.string().min(1).optional().describe("Resource id of the private endpoint.") })
          .strict()
          .optional(),
        privateLinkServiceConnectionState: z
          .object({
            status: z.string().min(1).describe("The private link service connection status."),
            description: z.string().min(1).describe("The private link service connection description."),
          })
          .strict()
          .describe("The connection state used to approve or reject the connection."),
      })
      .strict()
      .describe("Properties of the private endpoint connection."),
  })
  .strict();

const updateTagsSchema = connectionSchema
  .extend({
    tags: z.record(z.string()).describe("Resource tags to set on the private endpoint connection."),
  })
  .strict();

const createOrUpdateSchema = connectionSchema
  .extend({
    connection: connectionBodySchema.describe("The private endpoint connection to approve or reject."),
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
      name: "list_private_endpoint_connections_by_server",
      description: `Gets all private endpoint connections on a server (GET ${LIST_PATH}).`,
      method: "GET",
      path: LIST_PATH,
      operationId: "PrivateEndpointConnections_ListByServer",
      inputSchema: serverSchema,
      handler: (input) =>
        run(serverSchema, input, async (parsed): Promise<PrivateEndpointConnectionListResult> =>
          client.listByServer(parsed)
        ),
    },
    {
      name: "delete_private_endpoint_connection",
      description: `Deletes a private endpoint connection with a given name (DELETE ${ITEM_PATH}).`,
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "PrivateEndpointConnections_Delete",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<PrivateEndpointConnection | undefined> =>
          client.delete(parsed)
        ),
    },
    {
      name: "get_private_endpoint_connection",
      description: `Gets a private endpoint connection (GET ${ITEM_PATH}).`,
      method: "GET",
      path: ITEM_PATH,
      operationId: "PrivateEndpointConnections_Get",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<PrivateEndpointConnection> => client.get(parsed)),
    },
    {
      name: "update_private_endpoint_connection_tags",
      description: `Updates private endpoint connection with the specified tags (PATCH ${ITEM_PATH}).`,
      method: "PATCH",
      path: ITEM_PATH,
      operationId: "PrivateEndpointConnections_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<PrivateEndpointConnection> =>
          client.updateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              privateEndpointConnectionName: parsed.privateEndpointConnectionName,
            },
            { tags: parsed.tags }
          )
        ),
    },
    {
      name: "create_or_update_private_endpoint_connection",
      description: `Approve or reject a private endpoint connection with a given name (PUT ${ITEM_PATH}).`,
      method: "PUT",
      path: ITEM_PATH,
      operationId: "PrivateEndpointConnections_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<PrivateEndpointConnection> =>
          client.createOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              privateEndpointConnectionName: parsed.privateEndpointConnectionName,
            },
            parsed.connection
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

export type { ClientOptions };
