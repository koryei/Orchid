/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure API
 * Management private endpoint connection API (2023-03-01-preview).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link ApiManagementClient}.
 */
import { z } from "zod";
import { ApiManagementClient } from "./client";

/** A single MCP tool exposing one ARM control-plane operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ApiManagementClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: ApiManagementClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: ApiManagementClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

const CONNECTIONS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/privateEndpointConnections";
const LINK_RESOURCES = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/privateLinkResources";

// ---- shared parameter schemas ---------------------------------------------

const subscriptionId = z.string().uuid().describe("Azure subscription identifier (GUID)");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/, "Resource group names may only contain letters, digits, -, _, ., ( and )")
  .describe("Name of the resource group holding the API Management service");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .describe("Name of the API Management service instance");
const privateEndpointConnectionName = z
  .string()
  .min(1)
  .max(128)
  .describe("Name of the private endpoint connection");
const privateLinkSubResourceName = z
  .string()
  .min(1)
  .max(128)
  .describe("Name of the private link resource");

const scopeFields = { subscriptionId, resourceGroupName, serviceName };

const connectionStateSchema = z
  .object({
    status: z.string().min(1).optional(),
    description: z.string().optional(),
    actionsRequired: z.string().optional(),
  })
  .strict()
  .describe("Approval state of the private endpoint connection");

const privateEndpointSchema = z
  .object({ id: z.string().min(1).optional() })
  .strict()
  .describe("Reference to the private endpoint that opened the connection");

const connectionRequestSchema = z
  .object({
    id: z.string().optional(),
    properties: z
      .object({
        privateLinkServiceConnectionState: connectionStateSchema.optional(),
        privateEndpoint: privateEndpointSchema.optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Private endpoint connection request payload");

// ---- tools ----------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "private_endpoint_connection_list_by_service",
    description: "Lists all private endpoint connections of the API Management service instance.",
    method: "GET",
    path: CONNECTIONS,
    inputSchema: z.object({ ...scopeFields }).strict(),
    handler: (input, client) => client.listByService(input),
  }),
  defineTool({
    name: "private_endpoint_connection_get_by_name",
    description: "Gets the details of the private endpoint connection specified by its identifier.",
    method: "GET",
    path: `${CONNECTIONS}/{privateEndpointConnectionName}`,
    inputSchema: z.object({ ...scopeFields, privateEndpointConnectionName }).strict(),
    handler: (input, client) =>
      client.getByName(
        { subscriptionId: input.subscriptionId, resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        input.privateEndpointConnectionName
      ),
  }),
  defineTool({
    name: "private_endpoint_connection_create_or_update",
    description: "Creates a new private endpoint connection or updates an existing one.",
    method: "PUT",
    path: `${CONNECTIONS}/{privateEndpointConnectionName}`,
    inputSchema: z.object({ ...scopeFields, privateEndpointConnectionName, body: connectionRequestSchema }).strict(),
    handler: (input, client) =>
      client.createOrUpdate(
        { subscriptionId: input.subscriptionId, resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        input.privateEndpointConnectionName,
        input.body
      ),
  }),
  defineTool({
    name: "private_endpoint_connection_delete",
    description: "Deletes the specified private endpoint connection.",
    method: "DELETE",
    path: `${CONNECTIONS}/{privateEndpointConnectionName}`,
    inputSchema: z.object({ ...scopeFields, privateEndpointConnectionName }).strict(),
    handler: (input, client) =>
      client.delete(
        { subscriptionId: input.subscriptionId, resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        input.privateEndpointConnectionName
      ),
  }),
  defineTool({
    name: "private_endpoint_connection_list_private_link_resources",
    description: "Gets the private link resources of the API Management service instance.",
    method: "GET",
    path: LINK_RESOURCES,
    inputSchema: z.object({ ...scopeFields }).strict(),
    handler: (input, client) => client.listPrivateLinkResources(input),
  }),
  defineTool({
    name: "private_endpoint_connection_get_private_link_resource",
    description: "Gets a single private link resource of the API Management service instance.",
    method: "GET",
    path: `${LINK_RESOURCES}/{privateLinkSubResourceName}`,
    inputSchema: z.object({ ...scopeFields, privateLinkSubResourceName }).strict(),
    handler: (input, client) =>
      client.getPrivateLinkResource(
        { subscriptionId: input.subscriptionId, resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        input.privateLinkSubResourceName
      ),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(
  name: string,
  args: unknown,
  client: ApiManagementClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
