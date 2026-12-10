import { z } from "zod";
import {
  ApiError,
  PrivateEndpointConnectionsClient,
  type ConnectionScope,
  type PrivateEndpointConnection,
  type PrivateEndpointConnectionListResult,
  type ServerScope,
  type TagsObject,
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

/** Semantic MCP server exposing every operation of the MariaDB private endpoint API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mariadb-privateendpointconnections-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/privateEndpointConnections";
const ITEM_PATH = `${COLLECTION_PATH}/{privateEndpointConnectionName}`;

const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/, "Resource group name must match ^[-\\w\\._\\(\\)]+$")
  .describe("The name of the resource group. The name is case insensitive.");
const serverNameSchema = z.string().min(1).describe("The name of the server.");
const connectionNameSchema = z.string().min(1).describe("The name of the private endpoint connection.");

const privateEndpointPropertySchema = z
  .object({
    id: z.string().optional().describe("Resource id of the private endpoint."),
  })
  .strict()
  .describe("A private endpoint resource reference.");

const privateLinkServiceConnectionStateSchema = z
  .object({
    actionsRequired: z
      .string()
      .optional()
      .describe("The actions required for private link service connection."),
    description: z.string().describe("The private link service connection description."),
    status: z.string().describe("The private link service connection status."),
  })
  .strict()
  .describe("The private link service connection state.");

const privateEndpointConnectionPropertiesSchema = z
  .object({
    privateEndpoint: privateEndpointPropertySchema.optional(),
    privateLinkServiceConnectionState: privateLinkServiceConnectionStateSchema.optional(),
    provisioningState: z
      .string()
      .optional()
      .describe("State of the private endpoint connection."),
  })
  .strict()
  .describe("Properties of a private endpoint connection.");

const privateEndpointConnectionSchema: z.ZodType<PrivateEndpointConnection> = z
  .object({
    id: z.string().optional().describe("Fully qualified resource Id for the resource."),
    name: z.string().optional().describe("The name of the resource."),
    type: z.string().optional().describe("The type of the resource."),
    properties: privateEndpointConnectionPropertiesSchema.optional(),
  })
  .strict();

const tagsObjectSchema: z.ZodType<TagsObject> = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const serverScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
  })
  .strict();

const connectionScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    privateEndpointConnectionName: connectionNameSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    privateEndpointConnectionName: connectionNameSchema,
    body: privateEndpointConnectionSchema.describe(
      "The private endpoint connection to approve or reject."
    ),
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    privateEndpointConnectionName: connectionNameSchema,
    body: tagsObjectSchema.describe("Tags object for patch operations."),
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

function serverScope(parsed: z.infer<typeof serverScopeSchema>): ServerScope {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serverName: parsed.serverName,
  };
}

function connectionScope(parsed: z.infer<typeof connectionScopeSchema>): ConnectionScope {
  return {
    ...serverScope(parsed),
    privateEndpointConnectionName: parsed.privateEndpointConnectionName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: PrivateEndpointConnectionsClient): readonly McpTool[] {
  return [
    {
      name: "private_endpoint_connections_list_by_server",
      description: "Gets all private endpoint connections on a MariaDB server.",
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "PrivateEndpointConnections_ListByServer",
      inputSchema: serverScopeSchema,
      handler: (input) =>
        run(
          serverScopeSchema,
          input,
          async (parsed): Promise<PrivateEndpointConnectionListResult> =>
            client.listByServer(serverScope(parsed))
        ),
    },
    {
      name: "private_endpoint_connections_get",
      description: "Gets a private endpoint connection by name.",
      method: "GET",
      path: ITEM_PATH,
      operationId: "PrivateEndpointConnections_Get",
      inputSchema: connectionScopeSchema,
      handler: (input) =>
        run(
          connectionScopeSchema,
          input,
          async (parsed): Promise<PrivateEndpointConnection> => client.get(connectionScope(parsed))
        ),
    },
    {
      name: "private_endpoint_connections_create_or_update",
      description: "Approve or reject a private endpoint connection with a given name.",
      method: "PUT",
      path: ITEM_PATH,
      operationId: "PrivateEndpointConnections_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<PrivateEndpointConnection> =>
            client.createOrUpdate(connectionScope(parsed), parsed.body)
        ),
    },
    {
      name: "private_endpoint_connections_update_tags",
      description: "Updates tags on a private endpoint connection.",
      method: "PATCH",
      path: ITEM_PATH,
      operationId: "PrivateEndpointConnections_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(
          updateTagsSchema,
          input,
          async (parsed): Promise<PrivateEndpointConnection> =>
            client.updateTags(connectionScope(parsed), parsed.body)
        ),
    },
    {
      name: "private_endpoint_connections_delete",
      description: "Deletes a private endpoint connection with a given name.",
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "PrivateEndpointConnections_Delete",
      inputSchema: connectionScopeSchema,
      handler: (input) =>
        run(connectionScopeSchema, input, async (parsed): Promise<null> => {
          await client.delete(connectionScope(parsed));
          return null;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PrivateEndpointConnectionsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PrivateEndpointConnectionsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PrivateEndpointConnectionsClient());
