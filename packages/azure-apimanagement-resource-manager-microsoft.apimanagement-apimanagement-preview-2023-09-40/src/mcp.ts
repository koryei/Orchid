import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

/** Semantic MCP server exposing every operation of the private endpoint service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-40";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const CONNECTIONS_PATH = `${SERVICE_BASE}/privateEndpointConnections`;
const CONNECTION_PATH = `${CONNECTIONS_PATH}/{privateEndpointConnectionName}`;
const LINKS_PATH = `${SERVICE_BASE}/privateLinkResources`;
const LINK_PATH = `${LINKS_PATH}/{privateLinkSubResourceName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const connectionNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Name of the private endpoint connection");

const linkNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Name of the private link resource");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2023-09-01-preview)");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const connectionFields = { ...serviceFields, privateEndpointConnectionName: connectionNameSchema };
const linkFields = { ...serviceFields, privateLinkSubResourceName: linkNameSchema };

const serviceSchema = z.object(serviceFields).strict();
const connectionSchema = z.object(connectionFields).strict();
const linkSchema = z.object(linkFields).strict();

const connectionStateSchema = z
  .object({
    status: z.enum(["Pending", "Approved", "Rejected"]).optional(),
    description: z.string().max(2000).optional(),
    actionsRequired: z.string().max(2000).optional(),
  })
  .strict();

const privateEndpointSchema = z.object({ id: z.string().max(2000).optional() }).strict();

const propertiesSchema = z
  .object({
    privateEndpoint: privateEndpointSchema.optional(),
    privateLinkServiceConnectionState: connectionStateSchema,
    groupIds: z.array(z.string()).optional(),
    provisioningState: z.enum(["Succeeded", "Creating", "Deleting", "Failed"]).optional(),
  })
  .strict();

const requestBodySchema = z
  .object({
    id: z.string().max(2000).optional(),
    properties: propertiesSchema,
  })
  .strict();

const createSchema = z.object({ ...connectionFields, body: requestBodySchema }).strict();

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

interface ParsedService {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

function serviceArgs(parsed: ParsedService): {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
} {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "private_endpoint_connections_list_by_service",
      description:
        "Lists all private endpoint connections of the API Management service instance: GET .../service/{serviceName}/privateEndpointConnections.",
      method: "GET",
      path: CONNECTIONS_PATH,
      operationId: "PrivateEndpointConnection_ListByService",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<PrivateEndpointConnectionListResult> =>
          client.privateEndpointConnectionsListByService(serviceArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "private_endpoint_connections_get_by_name",
      description: "Gets the details of one private endpoint connection by its identifier.",
      method: "GET",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnection_GetByName",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<PrivateEndpointConnection> =>
          client.privateEndpointConnectionsGetByName(
            { ...serviceArgs(parsed), privateEndpointConnectionName: parsed.privateEndpointConnectionName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "private_endpoint_connections_create_or_update",
      description: "Creates a new private endpoint connection or updates an existing one (long running operation).",
      method: "PUT",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnection_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<PrivateEndpointConnection> =>
          client.privateEndpointConnectionsCreateOrUpdate(
            { ...serviceArgs(parsed), privateEndpointConnectionName: parsed.privateEndpointConnectionName },
            parsed.body as PrivateEndpointConnectionRequest,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "private_endpoint_connections_delete",
      description: "Deletes the specified private endpoint connection (long running operation).",
      method: "DELETE",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnection_Delete",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<string> => {
          await client.privateEndpointConnectionsDelete(
            { ...serviceArgs(parsed), privateEndpointConnectionName: parsed.privateEndpointConnectionName },
            { apiVersion: parsed.apiVersion }
          );
          return "Private endpoint connection deleted";
        }),
    },
    {
      name: "private_endpoint_connections_list_private_link_resources",
      description: "Gets the private link resources of the API Management service instance: GET .../privateLinkResources.",
      method: "GET",
      path: LINKS_PATH,
      operationId: "PrivateEndpointConnection_ListPrivateLinkResources",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<PrivateLinkResourceListResult> =>
          client.privateLinkResourcesList(serviceArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "private_endpoint_connections_get_private_link_resource",
      description: "Gets one private link resource by name: GET .../privateLinkResources/{privateLinkSubResourceName}.",
      method: "GET",
      path: LINK_PATH,
      operationId: "PrivateEndpointConnection_GetPrivateLinkResource",
      inputSchema: linkSchema,
      handler: (input) =>
        run(linkSchema, input, async (parsed): Promise<PrivateLinkResource> =>
          client.privateLinkResourcesGet(
            { ...serviceArgs(parsed), privateLinkSubResourceName: parsed.privateLinkSubResourceName },
            { apiVersion: parsed.apiVersion }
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
