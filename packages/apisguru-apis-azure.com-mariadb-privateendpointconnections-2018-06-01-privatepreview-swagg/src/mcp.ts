import { z } from "zod";
import {
  API_VERSION,
  ApiError,
  MariaDbPrivateEndpointConnectionsClient,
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

const SERVER_NAME =
  "apisguru-apis-azure.com-mariadb-privateendpointconnections-2018-06-01-privatepreview-swagg";
const SERVER_VERSION = API_VERSION;

const SERVER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/privateEndpointConnections";
const CONNECTION_PATH = `${SERVER_PATH}/{privateEndpointConnectionName}`;

const subPath = (label: string) =>
  z
    .string()
    .min(1)
    .max(90)
    .regex(/^(?!\.\.?$)[A-Za-z0-9][A-Za-z0-9._ ()-]*$/, `${label} must be a plain ARM path segment`)
    .refine((value) => !value.includes(".."), `${label} must not contain path traversal sequences`)
    .describe(label);

const subscriptionId = z
  .string()
  .regex(/^[0-9a-fA-F-]{1,64}$/, "subscriptionId must be a GUID-like ARM subscription id")
  .describe("The subscription ID that identifies an Azure subscription.");

const resourceGroupName = subPath(
  "resourceGroupName: the name of the resource group that contains the resource"
);
const serverName = subPath("serverName: the name of the Azure Database for MariaDB server");
const privateEndpointConnectionName = subPath(
  "privateEndpointConnectionName: the name of the private endpoint connection"
);

const serverSchema = z
  .object({ subscriptionId, resourceGroupName, serverName })
  .strict()
  .describe("Identifies a MariaDB server");

const connectionSchema = z
  .object({ subscriptionId, resourceGroupName, serverName, privateEndpointConnectionName })
  .strict()
  .describe("Identifies one private endpoint connection of a MariaDB server");

const privateLinkServiceConnectionStateSchema = z
  .object({
    status: z
      .enum(["Approved", "Rejected", "Pending", "Disconnected"])
      .describe("The private link service connection status."),
    description: z.string().min(1).max(512).describe("Connection description / justification."),
    actionsRequired: z.string().max(512).optional().describe("Actions required by the service."),
  })
  .strict();

const privateEndpointPropertySchema = z
  .object({ id: z.string().min(1).max(1024).optional().describe("Resource id of the private endpoint.") })
  .strict();

const propertiesSchema = z
  .object({
    privateEndpoint: privateEndpointPropertySchema.optional(),
    privateLinkServiceConnectionState: privateLinkServiceConnectionStateSchema.optional(),
    provisioningState: z.string().max(128).optional(),
  })
  .strict();

const connectionBodySchema = z
  .object({
    id: z.string().max(1024).optional(),
    name: z.string().max(256).optional(),
    type: z.string().max(256).optional(),
    properties: propertiesSchema.optional(),
  })
  .strict()
  .describe("A private endpoint connection payload");

const tagsSchema = z
  .object({
    tags: z
      .record(z.string().max(256))
      .optional()
      .describe("Resource tags applied to the private endpoint connection."),
  })
  .strict()
  .describe("Tags object for patch operations");

const createOrUpdateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serverName,
    privateEndpointConnectionName,
    body: connectionBodySchema.describe("The private endpoint connection to approve or reject"),
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serverName,
    privateEndpointConnectionName,
    body: tagsSchema.describe("The tags to apply"),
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
    return errorResult(
      new Error(parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; "))
    );
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(
  client: MariaDbPrivateEndpointConnectionsClient
): readonly McpTool[] {
  return [
    {
      name: "private_endpoint_connections_list_by_server",
      description:
        "Gets all private endpoint connections on a MariaDB server (GET /privateEndpointConnections).",
      method: "GET",
      path: SERVER_PATH,
      operationId: "PrivateEndpointConnections_ListByServer",
      inputSchema: serverSchema,
      handler: (input) =>
        run(
          serverSchema,
          input,
          async (parsed): Promise<PrivateEndpointConnectionListResult> =>
            client.listByServer({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
            })
        ),
    },
    {
      name: "private_endpoint_connections_delete",
      description: "Deletes a private endpoint connection with a given name (DELETE).",
      method: "DELETE",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnections_Delete",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed) => {
          await client.deleteConnection({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            privateEndpointConnectionName: parsed.privateEndpointConnectionName,
          });
          return { deleted: true };
        }),
    },
    {
      name: "private_endpoint_connections_get",
      description: "Gets a private endpoint connection (GET by name).",
      method: "GET",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnections_Get",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(
          connectionSchema,
          input,
          async (parsed): Promise<PrivateEndpointConnection> =>
            client.get({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              privateEndpointConnectionName: parsed.privateEndpointConnectionName,
            })
        ),
    },
    {
      name: "private_endpoint_connections_update_tags",
      description: "Updates private endpoint connection with the specified tags (PATCH).",
      method: "PATCH",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnections_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(
          updateTagsSchema,
          input,
          async (parsed): Promise<PrivateEndpointConnection> =>
            client.updateTags(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serverName: parsed.serverName,
                privateEndpointConnectionName: parsed.privateEndpointConnectionName,
              },
              parsed.body
            )
        ),
    },
    {
      name: "private_endpoint_connections_create_or_update",
      description:
        "Approve or reject a private endpoint connection with a given name (PUT).",
      method: "PUT",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnections_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<PrivateEndpointConnection> =>
            client.createOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serverName: parsed.serverName,
                privateEndpointConnectionName: parsed.privateEndpointConnectionName,
              },
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MariaDbPrivateEndpointConnectionsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MariaDbPrivateEndpointConnectionsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MariaDbPrivateEndpointConnectionsClient());

export type { ClientOptions };
