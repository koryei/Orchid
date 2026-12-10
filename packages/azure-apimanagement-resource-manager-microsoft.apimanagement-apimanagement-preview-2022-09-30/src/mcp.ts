import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PrivateEndpointConnection,
  type PrivateEndpointConnectionListResult,
  type PrivateEndpointConnectionRequest,
  type PrivateLinkResource,
  type PrivateLinkResourceListResult,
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

/** Semantic MCP server exposing every operation of the ApiManagement API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-30";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const CONNECTION_PATH = `${SERVICE_PATH}/privateEndpointConnections/{privateEndpointConnectionName}`;
const LINK_PATH = `${SERVICE_PATH}/privateLinkResources/{privateLinkSubResourceName}`;

const serviceScopeSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription id"),
    resourceGroupName: z.string().min(1).describe("Resource group containing the service"),
    serviceName: z.string().min(1).describe("API Management service name"),
  })
  .strict();

const connectionScopeSchema = serviceScopeSchema
  .extend({
    privateEndpointConnectionName: z.string().min(1).describe("Private endpoint connection name"),
  })
  .strict();

const linkScopeSchema = serviceScopeSchema
  .extend({
    privateLinkSubResourceName: z.string().min(1).describe("Private link sub-resource name"),
  })
  .strict();

const connectionStateSchema = z
  .object({
    status: z.string().min(1).describe("Approved, Rejected or Pending"),
    description: z.string().optional().describe("Free-form justification"),
  })
  .strict();

const createOrUpdateSchema = connectionScopeSchema
  .extend({
    body: z
      .object({
        id: z.string().optional(),
        properties: z
          .object({
            privateLinkServiceConnectionState: connectionStateSchema,
            privateEndpoint: z.object({ id: z.string().optional() }).strict().optional(),
          })
          .strict()
          .describe("Private endpoint connection properties"),
      })
      .strict()
      .describe("PrivateEndpointConnectionRequest payload"),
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
      name: "private_endpoint_connection_list_by_service",
      description: `List every private endpoint connection of an API Management service (GET ${SERVICE_PATH}/privateEndpointConnections).`,
      method: "GET",
      path: `${SERVICE_PATH}/privateEndpointConnections`,
      operationId: "PrivateEndpointConnection_ListByService",
      inputSchema: serviceScopeSchema,
      handler: (input) =>
        run(serviceScopeSchema, input, async (parsed): Promise<PrivateEndpointConnectionListResult> =>
          client.listByService(parsed)
        ),
    },
    {
      name: "private_endpoint_connection_get_by_name",
      description: `Read one private endpoint connection by name (GET ${CONNECTION_PATH}).`,
      method: "GET",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnection_GetByName",
      inputSchema: connectionScopeSchema,
      handler: (input) =>
        run(connectionScopeSchema, input, async (parsed): Promise<PrivateEndpointConnection> =>
          client.getByName(parsed)
        ),
    },
    {
      name: "private_endpoint_connection_create_or_update",
      description: `Approve or reject a private endpoint connection (PUT ${CONNECTION_PATH}).`,
      method: "PUT",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnection_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<PrivateEndpointConnection> =>
          client.createOrUpdate(parsed, parsed.body as PrivateEndpointConnectionRequest)
        ),
    },
    {
      name: "private_endpoint_connection_delete",
      description: `Delete a private endpoint connection (DELETE ${CONNECTION_PATH}).`,
      method: "DELETE",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnection_Delete",
      inputSchema: connectionScopeSchema,
      handler: (input) =>
        run(connectionScopeSchema, input, async (parsed): Promise<void> => client.delete(parsed)),
    },
    {
      name: "private_endpoint_connection_list_private_link_resources",
      description: `List private link resources of the service (GET ${SERVICE_PATH}/privateLinkResources).`,
      method: "GET",
      path: `${SERVICE_PATH}/privateLinkResources`,
      operationId: "PrivateEndpointConnection_ListPrivateLinkResources",
      inputSchema: serviceScopeSchema,
      handler: (input) =>
        run(serviceScopeSchema, input, async (parsed): Promise<PrivateLinkResourceListResult> =>
          client.listPrivateLinkResources(parsed)
        ),
    },
    {
      name: "private_endpoint_connection_get_private_link_resource",
      description: `Read one private link resource by name (GET ${LINK_PATH}).`,
      method: "GET",
      path: LINK_PATH,
      operationId: "PrivateEndpointConnection_GetPrivateLinkResource",
      inputSchema: linkScopeSchema,
      handler: (input) =>
        run(linkScopeSchema, input, async (parsed): Promise<PrivateLinkResource> =>
          client.getPrivateLinkResource(parsed)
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
