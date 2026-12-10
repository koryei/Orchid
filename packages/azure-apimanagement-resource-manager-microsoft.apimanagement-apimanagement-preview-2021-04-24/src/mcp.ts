import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PrivateEndpointConnection,
  type PrivateEndpointConnectionListResult,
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

/** Semantic MCP server exposing every operation of the API Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-24";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client subscription when omitted");
const resourceGroupName = z.string().min(1).describe("Resource group name");
const serviceName = z.string().min(1).describe("API Management service name");
const privateEndpointConnectionName = z
  .string()
  .min(1)
  .describe("Name of the private endpoint connection");
const privateLinkSubResourceName = z.string().min(1).describe("Name of the private link resource");

const connectionStateSchema = z
  .object({
    status: z
      .string()
      .min(1)
      .optional()
      .describe("Connection state, e.g. Approved, Rejected, Pending, Disconnected"),
    description: z.string().optional().describe("Human readable justification"),
    actionsRequired: z.string().optional().describe("Actions required by the customer"),
  })
  .strict();

const connectionRequestSchema = z
  .object({
    id: z.string().optional().describe("Resource id of the private endpoint connection"),
    properties: z
      .object({
        privateEndpoint: z
          .object({ id: z.string().optional().describe("Private endpoint resource id") })
          .strict()
          .optional(),
        privateLinkServiceConnectionState: connectionStateSchema
          .optional()
          .describe("Approve or reject the connection request"),
        provisioningState: z.string().optional().describe("Read-only provisioning state"),
      })
      .strict()
      .optional(),
  })
  .strict();

const scopeShape = {
  subscriptionId,
  resourceGroupName,
  serviceName,
} as const;

const listConnectionsSchema = z.object(scopeShape).strict();
const connectionSchema = z
  .object({ ...scopeShape, privateEndpointConnectionName })
  .strict();
const createConnectionSchema = z
  .object({ ...scopeShape, privateEndpointConnectionName, body: connectionRequestSchema })
  .strict();
const listLinkResourcesSchema = z.object(scopeShape).strict();
const linkResourceSchema = z
  .object({ ...scopeShape, privateLinkSubResourceName })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "" : typeof data === "string" ? data : JSON.stringify(data);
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
      description:
        "Lists all private endpoint connections of the API Management service instance (GET privateEndpointConnections).",
      method: "GET",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/privateEndpointConnections",
      operationId: "PrivateEndpointConnection_ListByService",
      inputSchema: listConnectionsSchema,
      handler: (input) =>
        run(
          listConnectionsSchema,
          input,
          async (parsed): Promise<PrivateEndpointConnectionListResult> =>
            client.listPrivateEndpointConnections(parsed)
        ),
    },
    {
      name: "private_endpoint_connection_get_by_name",
      description:
        "Gets the details of the private endpoint connection specified by its identifier (GET privateEndpointConnections/{name}).",
      method: "GET",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/privateEndpointConnections/{privateEndpointConnectionName}",
      operationId: "PrivateEndpointConnection_GetByName",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(
          connectionSchema,
          input,
          async (parsed): Promise<PrivateEndpointConnection> =>
            client.getPrivateEndpointConnection(parsed)
        ),
    },
    {
      name: "private_endpoint_connection_create_or_update",
      description:
        "Creates a new private endpoint connection or updates an existing one, approving or rejecting the request (PUT privateEndpointConnections/{name}).",
      method: "PUT",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/privateEndpointConnections/{privateEndpointConnectionName}",
      operationId: "PrivateEndpointConnection_CreateOrUpdate",
      inputSchema: createConnectionSchema,
      handler: (input) =>
        run(
          createConnectionSchema,
          input,
          async (parsed): Promise<PrivateEndpointConnection> =>
            client.createOrUpdatePrivateEndpointConnection(parsed)
        ),
    },
    {
      name: "private_endpoint_connection_delete",
      description:
        "Deletes the specified private endpoint connection (DELETE privateEndpointConnections/{name}).",
      method: "DELETE",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/privateEndpointConnections/{privateEndpointConnectionName}",
      operationId: "PrivateEndpointConnection_Delete",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<void> => {
          await client.deletePrivateEndpointConnection(parsed);
        }),
    },
    {
      name: "private_endpoint_connection_list_private_link_resources",
      description:
        "Gets the private link resources of the API Management service (GET privateLinkResources).",
      method: "GET",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/privateLinkResources",
      operationId: "PrivateEndpointConnection_ListPrivateLinkResources",
      inputSchema: listLinkResourcesSchema,
      handler: (input) =>
        run(
          listLinkResourcesSchema,
          input,
          async (parsed): Promise<PrivateLinkResourceListResult> => client.listPrivateLinkResources(parsed)
        ),
    },
    {
      name: "private_endpoint_connection_get_private_link_resource",
      description:
        "Gets a single private link resource by sub-resource name (GET privateLinkResources/{name}).",
      method: "GET",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/privateLinkResources/{privateLinkSubResourceName}",
      operationId: "PrivateEndpointConnection_GetPrivateLinkResource",
      inputSchema: linkResourceSchema,
      handler: (input) =>
        run(
          linkResourceSchema,
          input,
          async (parsed): Promise<PrivateLinkResource> => client.getPrivateLinkResource(parsed)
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
