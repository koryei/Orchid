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

/** Semantic MCP server exposing every operation of the API Management private link API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-33";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const CONNECTIONS_PATH = `${SERVICE_PATH}/privateEndpointConnections`;
const CONNECTION_PATH = `${CONNECTIONS_PATH}/{privateEndpointConnectionName}`;
const LINK_RESOURCES_PATH = `${SERVICE_PATH}/privateLinkResources`;
const LINK_RESOURCE_PATH = `${LINK_RESOURCES_PATH}/{privateLinkSubResourceName}`;

const serviceShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription id"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const serviceSchema = z.object(serviceShape).strict();

const connectionSchema = z
  .object({
    ...serviceShape,
    privateEndpointConnectionName: z.string().min(1).describe("Name of the private endpoint connection"),
  })
  .strict();

const connectionBodySchema = z
  .object({
    id: z.string().optional().describe("Resource id of the connection"),
    properties: z
      .object({
        privateEndpoint: z.object({ id: z.string().optional() }).nullish(),
        privateLinkServiceConnectionState: z
          .object({
            status: z.string().optional().describe("Approved, Rejected or Pending"),
            description: z.string().optional(),
            actionsRequired: z.string().optional(),
          })
          .nullish(),
        provisioningState: z.string().optional(),
      })
      .optional(),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...serviceShape,
    privateEndpointConnectionName: z.string().min(1).describe("Name of the private endpoint connection"),
    body: connectionBodySchema.describe("Private endpoint connection request payload"),
  })
  .strict();

const linkResourceSchema = z
  .object({
    ...serviceShape,
    privateLinkSubResourceName: z.string().min(1).describe("Name of the private link resource"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "deleted" }] };
  }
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
      name: "private_endpoint_connection_list_by_service",
      description: "Lists all private endpoint connections of the API Management service instance.",
      method: "GET",
      path: CONNECTIONS_PATH,
      operationId: "PrivateEndpointConnection_ListByService",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<PrivateEndpointConnectionListResult> =>
          client.listByService(parsed)
        ),
    },
    {
      name: "private_endpoint_connection_get_by_name",
      description: "Gets the details of the private endpoint connection specified by its identifier.",
      method: "GET",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnection_GetByName",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<PrivateEndpointConnection> =>
          client.getByName(parsed)
        ),
    },
    {
      name: "private_endpoint_connection_create_or_update",
      description: "Creates a new private endpoint connection or updates an existing one (approve or reject).",
      method: "PUT",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnection_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<PrivateEndpointConnection> => {
          const { body, ...params } = parsed;
          return client.createOrUpdate(params, body);
        }),
    },
    {
      name: "private_endpoint_connection_delete",
      description: "Deletes the specified private endpoint connection.",
      method: "DELETE",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnection_Delete",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<string> => {
          await client.deleteConnection(parsed);
          return "deleted";
        }),
    },
    {
      name: "private_endpoint_connection_list_private_link_resources",
      description: "Gets the private link resources of the API Management service instance.",
      method: "GET",
      path: LINK_RESOURCES_PATH,
      operationId: "PrivateEndpointConnection_ListPrivateLinkResources",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<PrivateLinkResourceListResult> =>
          client.listPrivateLinkResources(parsed)
        ),
    },
    {
      name: "private_endpoint_connection_get_private_link_resource",
      description: "Gets a single private link resource by name.",
      method: "GET",
      path: LINK_RESOURCE_PATH,
      operationId: "PrivateEndpointConnection_GetPrivateLinkResource",
      inputSchema: linkResourceSchema,
      handler: (input) =>
        run(linkResourceSchema, input, async (parsed): Promise<PrivateLinkResource> =>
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
