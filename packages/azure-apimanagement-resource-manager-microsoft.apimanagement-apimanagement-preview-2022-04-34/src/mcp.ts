/**
 * Semantic MCP server for the Azure API Management Private Endpoint
 * Connection REST API.
 *
 * Every OpenAPI operation is exposed as a single MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link ApiManagementClient}.
 */
import { z } from "zod";
import {
  ApiManagementClient,
  type ClientConfig,
  type PrivateEndpointConnectionRequest,
  type ServiceScope,
} from "./client.js";

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription ID; defaults to the client configuration.");
const resourceGroupName = z.string().min(1).describe("Name of the Azure resource group.");
const serviceName = z.string().min(1).describe("Name of the API Management service instance.");
const privateEndpointConnectionName = z
  .string()
  .min(1)
  .describe("Name of the private endpoint connection.");
const privateLinkSubResourceName = z
  .string()
  .min(1)
  .describe("Name of the private link sub-resource.");

const connectionStateSchema = z
  .object({
    status: z.string().optional().describe("Status of the connection, e.g. 'Approved' or 'Rejected'."),
    description: z.string().optional().describe("Human readable description of the connection state."),
    actionsRequired: z.string().optional().describe("Actions required to move the connection forward."),
  })
  .strict();

const privateEndpointSchema = z
  .object({
    id: z.string().optional().describe("Resource identifier of the private endpoint."),
    resourceId: z.string().optional().describe("ARM resource ID of the private endpoint."),
    subnetArmId: z.string().optional().describe("ARM resource ID of the subnet."),
  })
  .strict();

const connectionPropertiesSchema = z
  .object({
    privateEndpoint: privateEndpointSchema.optional(),
    privateLinkServiceConnectionState: connectionStateSchema.optional(),
    provisioningState: z.string().optional().describe("Provisioning state of the connection."),
  })
  .strict();

const connectionRequestSchema = z
  .object({
    id: z.string().optional().describe("Resource identifier of the connection."),
    properties: connectionPropertiesSchema.optional(),
  })
  .strict();

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ApiManagementClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(input);
      return definition.handler(parsed, context);
    },
  };
}

interface ScopeInput {
  readonly subscriptionId?: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

interface ConnectionInput extends ScopeInput {
  readonly privateEndpointConnectionName: string;
}

interface LinkResourceInput extends ScopeInput {
  readonly privateLinkSubResourceName: string;
}

function toScope(input: ScopeInput): ServiceScope {
  return {
    subscriptionId: input.subscriptionId,
    resourceGroupName: input.resourceGroupName,
    serviceName: input.serviceName,
  };
}

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const CONNECTION_PATH = `${SERVICE_BASE}/privateEndpointConnections/{privateEndpointConnectionName}`;

const LINK_RESOURCE_PATH = `${SERVICE_BASE}/privateLinkResources/{privateLinkSubResourceName}`;

const scopeShape = { subscriptionId, resourceGroupName, serviceName };

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "apim_privateEndpointConnection_listByService",
    description:
      "List all private endpoint connections of an API Management service instance.",
    method: "GET",
    path: `${SERVICE_BASE}/privateEndpointConnections`,
    operationId: "PrivateEndpointConnection_ListByService",
    inputSchema: z.object({ ...scopeShape }).strict(),
    handler: (input: ScopeInput, { client }) => client.listByService(toScope(input)),
  }),
  defineTool({
    name: "apim_privateEndpointConnection_getByName",
    description: "Get the details of a private endpoint connection by its identifier.",
    method: "GET",
    path: CONNECTION_PATH,
    operationId: "PrivateEndpointConnection_GetByName",
    inputSchema: z.object({ ...scopeShape, privateEndpointConnectionName }).strict(),
    handler: (input: ConnectionInput, { client }) =>
      client.getByName(toScope(input), input.privateEndpointConnectionName),
  }),
  defineTool({
    name: "apim_privateEndpointConnection_createOrUpdate",
    description: "Create a new private endpoint connection or update an existing one.",
    method: "PUT",
    path: CONNECTION_PATH,
    operationId: "PrivateEndpointConnection_CreateOrUpdate",
    inputSchema: z
      .object({ ...scopeShape, privateEndpointConnectionName, body: connectionRequestSchema })
      .strict(),
    handler: (
      input: ConnectionInput & { readonly body: PrivateEndpointConnectionRequest },
      { client }
    ) => client.createOrUpdate(toScope(input), input.privateEndpointConnectionName, input.body),
  }),
  defineTool({
    name: "apim_privateEndpointConnection_delete",
    description: "Delete the specified private endpoint connection.",
    method: "DELETE",
    path: CONNECTION_PATH,
    operationId: "PrivateEndpointConnection_Delete",
    inputSchema: z.object({ ...scopeShape, privateEndpointConnectionName }).strict(),
    handler: (input: ConnectionInput, { client }) =>
      client.delete(toScope(input), input.privateEndpointConnectionName),
  }),
  defineTool({
    name: "apim_privateEndpointConnection_listPrivateLinkResources",
    description: "List the private link resources exposed by an API Management service.",
    method: "GET",
    path: `${SERVICE_BASE}/privateLinkResources`,
    operationId: "PrivateEndpointConnection_ListPrivateLinkResources",
    inputSchema: z.object({ ...scopeShape }).strict(),
    handler: (input: ScopeInput, { client }) => client.listPrivateLinkResources(toScope(input)),
  }),
  defineTool({
    name: "apim_privateEndpointConnection_getPrivateLinkResource",
    description: "Get a single private link resource of an API Management service.",
    method: "GET",
    path: LINK_RESOURCE_PATH,
    operationId: "PrivateEndpointConnection_GetPrivateLinkResource",
    inputSchema: z.object({ ...scopeShape, privateLinkSubResourceName }).strict(),
    handler: (input: LinkResourceInput, { client }) =>
      client.getPrivateLinkResource(toScope(input), input.privateLinkSubResourceName),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new ApiManagementClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
