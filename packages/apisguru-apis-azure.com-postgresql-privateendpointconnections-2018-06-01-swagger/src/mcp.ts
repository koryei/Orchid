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

/** Semantic MCP server exposing every operation of the PostgreSQL ARM API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-postgresql-privateendpointconnections-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const CONNECTIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/privateEndpointConnections";

const CONNECTION_PATH = `${CONNECTIONS_PATH}/{privateEndpointConnectionName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for this operation, e.g. 2018-06-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The ID of the target subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/)
  .describe("The name of the resource group. The name is case insensitive");

const serverNameSchema = z.string().min(1).describe("The name of the server");

const privateEndpointConnectionNameSchema = z
  .string()
  .min(1)
  .describe("The name of the private endpoint connection");

const privateEndpointConnectionSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        privateEndpoint: z.object({ id: z.string().optional() }).optional(),
        privateLinkServiceConnectionState: z
          .object({
            actionsRequired: z.string().optional(),
            description: z.string(),
            status: z.string(),
          })
          .optional(),
        provisioningState: z.string().optional(),
      })
      .optional(),
  })
  .describe("A private endpoint connection resource to create or update");

const listByServerSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    privateEndpointConnectionName: privateEndpointConnectionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    privateEndpointConnectionName: privateEndpointConnectionNameSchema,
    apiVersion: apiVersionSchema,
    connection: privateEndpointConnectionSchema,
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    privateEndpointConnectionName: privateEndpointConnectionNameSchema,
    apiVersion: apiVersionSchema,
    tags: z.record(z.string()).describe("Resource tags to apply"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
  }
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
      name: "private_endpoint_connections_list_by_server",
      description:
        "Gets all private endpoint connections on a server from GET " + `${CONNECTIONS_PATH}.`,
      method: "GET",
      path: CONNECTIONS_PATH,
      operationId: "PrivateEndpointConnections_ListByServer",
      inputSchema: listByServerSchema,
      handler: (input) =>
        run(
          listByServerSchema,
          input,
          async (parsed): Promise<PrivateEndpointConnectionListResult> =>
            client.privateEndpointConnectionsListByServer({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "private_endpoint_connections_get",
      description: "Gets a private endpoint connection from GET " + `${CONNECTION_PATH}.`,
      method: "GET",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnections_Get",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(
          connectionSchema,
          input,
          async (parsed): Promise<PrivateEndpointConnection> =>
            client.privateEndpointConnectionsGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              privateEndpointConnectionName: parsed.privateEndpointConnectionName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "private_endpoint_connections_create_or_update",
      description:
        "Approve or reject a private endpoint connection with a given name from PUT " +
        `${CONNECTION_PATH}.`,
      method: "PUT",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnections_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<PrivateEndpointConnection> =>
            client.privateEndpointConnectionsCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              privateEndpointConnectionName: parsed.privateEndpointConnectionName,
              apiVersion: parsed.apiVersion,
              connection: parsed.connection,
            })
        ),
    },
    {
      name: "private_endpoint_connections_update_tags",
      description:
        "Updates a private endpoint connection with the specified tags from PATCH " +
        `${CONNECTION_PATH}.`,
      method: "PATCH",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnections_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(
          updateTagsSchema,
          input,
          async (parsed): Promise<PrivateEndpointConnection> =>
            client.privateEndpointConnectionsUpdateTags({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              privateEndpointConnectionName: parsed.privateEndpointConnectionName,
              apiVersion: parsed.apiVersion,
              tags: parsed.tags,
            })
        ),
    },
    {
      name: "private_endpoint_connections_delete",
      description:
        "Deletes a private endpoint connection with a given name from DELETE " +
        `${CONNECTION_PATH}.`,
      method: "DELETE",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnections_Delete",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(
          connectionSchema,
          input,
          async (parsed): Promise<PrivateEndpointConnection | undefined> =>
            client.privateEndpointConnectionsDelete({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              privateEndpointConnectionName: parsed.privateEndpointConnectionName,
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

export type { ClientOptions };
