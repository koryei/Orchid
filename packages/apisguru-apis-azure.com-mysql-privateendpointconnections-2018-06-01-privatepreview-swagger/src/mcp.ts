import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PrivateEndpointConnection,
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

/** Semantic MCP server exposing every operation of the Azure MySQL API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mysql-privateendpointconnections-2018-06-01-privatepreview-swagger";
const SERVER_VERSION = "0.0.1";

const CONNECTIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/privateEndpointConnections";
const CONNECTION_PATH = `${CONNECTIONS_PATH}/{privateEndpointConnectionName}`;

const scopeShape = {
  subscriptionId: z
    .string()
    .min(1)
    .optional()
    .describe("Azure subscription id; falls back to the client default"),
  resourceGroupName: z
    .string()
    .min(1)
    .optional()
    .describe("Resource group containing the server; falls back to the client default"),
  serverName: z.string().min(1).optional().describe("MySQL server name; falls back to the client default"),
};

const connectionSchema = z
  .object({
    ...scopeShape,
    privateEndpointConnectionName: z
      .string()
      .min(1)
      .describe("Name of the private endpoint connection"),
  })
  .strict();

const listSchema = z.object(scopeShape).strict();

const linkStateSchema = z
  .object({
    status: z.string().min(1).describe("Connection status, e.g. Approved or Rejected"),
    description: z.string().min(1).describe("Human readable justification"),
    actionsRequired: z.string().optional().describe("Actions required for the connection"),
  })
  .strict();

const connectionBodySchema = z
  .object({
    id: z.string().optional().describe("Resource id"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    properties: z
      .object({
        privateEndpoint: z.object({ id: z.string().optional() }).strict().optional(),
        privateLinkServiceConnectionState: linkStateSchema.optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const updateTagsSchema = z
  .object({
    ...scopeShape,
    privateEndpointConnectionName: z
      .string()
      .min(1)
      .describe("Name of the private endpoint connection"),
    tags: z.record(z.string()).describe("Resource tags to apply"),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...scopeShape,
    privateEndpointConnectionName: z
      .string()
      .min(1)
      .describe("Name of the private endpoint connection"),
    body: connectionBodySchema.describe("Private endpoint connection payload to approve or reject"),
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
      name: "private_endpoint_connections_list_by_server",
      description:
        "List every private endpoint connection on a MySQL server (GET .../privateEndpointConnections).",
      method: "GET",
      path: CONNECTIONS_PATH,
      operationId: "PrivateEndpointConnections_ListByServer",
      inputSchema: listSchema,
      handler: (input) => run(listSchema, input, async (parsed) => client.listByServer(parsed)),
    },
    {
      name: "private_endpoint_connections_get",
      description: "Get a single private endpoint connection by name (GET .../{name}).",
      method: "GET",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnections_Get",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<PrivateEndpointConnection> => client.get(parsed)),
    },
    {
      name: "private_endpoint_connections_create_or_update",
      description: "Approve or reject a private endpoint connection (PUT .../{name}).",
      method: "PUT",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnections_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed) =>
          client.createOrUpdate({
            ...parsed,
            body: parsed.body as PrivateEndpointConnection,
          })
        ),
    },
    {
      name: "private_endpoint_connections_update_tags",
      description: "Update tags on a private endpoint connection (PATCH .../{name}).",
      method: "PATCH",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnections_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed) =>
          client.updateTags({
            ...parsed,
            body: { tags: parsed.tags },
          })
        ),
    },
    {
      name: "private_endpoint_connections_delete",
      description: "Delete a private endpoint connection by name (DELETE .../{name}).",
      method: "DELETE",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnections_Delete",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<string> => {
          await client.delete(parsed);
          return "deleted";
        }),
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
