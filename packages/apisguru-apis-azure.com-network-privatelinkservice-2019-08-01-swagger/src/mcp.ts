import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckPrivateLinkServiceVisibilityRequest,
  type ClientOptions,
  type PrivateEndpointConnection,
  type PrivateLinkService,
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

/** Semantic MCP server exposing every operation of the Private Link Service API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-privatelinkservice-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");
const apiVersion = z.string().min(1).optional().describe("Client API version, defaults to 2019-08-01");
const location = z.string().min(1).describe("The location of the domain name");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const serviceName = z.string().min(1).describe("The name of the private link service");
const peConnectionName = z.string().min(1).describe("The name of the private end point connection");

const visibilityRequest: z.ZodType<CheckPrivateLinkServiceVisibilityRequest> = z
  .object({
    privateLinkServiceAlias: z.string().optional().describe("The alias of the private link service"),
  })
  .strict()
  .describe("The request body of CheckPrivateLinkService API call");

const resourceSetSchema = z.object({ subscriptions: z.array(z.string()).optional() });

const privateLinkServiceBody: z.ZodType<PrivateLinkService> = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        fqdns: z.array(z.string()).optional(),
        autoApproval: resourceSetSchema.optional(),
        visibility: resourceSetSchema.optional(),
        ipConfigurations: z
          .array(
            z.object({
              name: z.string().optional(),
              properties: z
                .object({
                  primary: z.boolean().optional(),
                  privateIPAddress: z.string().optional(),
                  privateIPAddressVersion: z.string().optional(),
                  privateIPAllocationMethod: z.string().optional(),
                  subnet: z.object({ id: z.string().optional() }).optional(),
                })
                .optional(),
            })
          )
          .optional(),
        loadBalancerFrontendIpConfigurations: z.array(z.object({ id: z.string().optional() })).optional(),
      })
      .optional(),
  })
  .describe("Parameters supplied to the create or update private link service operation");

const privateEndpointConnectionBody: z.ZodType<PrivateEndpointConnection> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        privateEndpoint: z.object({ id: z.string().optional() }).optional(),
        privateLinkServiceConnectionState: z
          .object({
            actionsRequired: z.string().optional(),
            description: z.string().optional(),
            status: z.string().optional(),
          })
          .optional(),
      })
      .optional(),
  })
  .describe("Parameters supplied to approve or reject the private end point connection");

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "ok" }] };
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

const autoApprovedSubSchema = z.object({ subscriptionId, location, apiVersion }).strict();
const checkVisibilitySubSchema = z
  .object({ subscriptionId, location, apiVersion, body: visibilityRequest })
  .strict();
const listBySubscriptionSchema = z.object({ subscriptionId, apiVersion }).strict();
const autoApprovedRgSchema = z
  .object({ subscriptionId, resourceGroupName, location, apiVersion })
  .strict();
const checkVisibilityRgSchema = z
  .object({ subscriptionId, resourceGroupName, location, apiVersion, body: visibilityRequest })
  .strict();
const listSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();
const serviceSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, apiVersion })
  .strict();
const getSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    apiVersion,
    expand: z.string().optional().describe("Expands referenced resources"),
  })
  .strict();
const createSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, apiVersion, body: privateLinkServiceBody })
  .strict();
const peConnectionSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, peConnectionName, apiVersion })
  .strict();
const updatePeConnectionSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    peConnectionName,
    apiVersion,
    body: privateEndpointConnectionBody,
  })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_auto_approved_private_link_services",
      description:
        "Returns all of the private link service ids that can be linked to a Private Endpoint with auto approved in this subscription in this region.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/autoApprovedPrivateLinkServices",
      operationId: "PrivateLinkServices_ListAutoApprovedPrivateLinkServices",
      inputSchema: autoApprovedSubSchema,
      handler: (input) =>
        run(autoApprovedSubSchema, input, async (parsed) =>
          client.listAutoApprovedPrivateLinkServices({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "check_private_link_service_visibility",
      description: "Checks whether the subscription is visible to private link service.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/checkPrivateLinkServiceVisibility",
      operationId: "PrivateLinkServices_CheckPrivateLinkServiceVisibility",
      inputSchema: checkVisibilitySubSchema,
      handler: (input) =>
        run(checkVisibilitySubSchema, input, async (parsed) =>
          client.checkPrivateLinkServiceVisibility({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "list_by_subscription",
      description: "Gets all private link service in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/privateLinkServices",
      operationId: "PrivateLinkServices_ListBySubscription",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(listBySubscriptionSchema, input, async (parsed) =>
          client.listBySubscription({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "list_auto_approved_private_link_services_by_resource_group",
      description:
        "Returns all of the private link service ids that can be linked to a Private Endpoint with auto approved in this subscription in this region, scoped to a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/autoApprovedPrivateLinkServices",
      operationId: "PrivateLinkServices_ListAutoApprovedPrivateLinkServicesByResourceGroup",
      inputSchema: autoApprovedRgSchema,
      handler: (input) =>
        run(autoApprovedRgSchema, input, async (parsed) =>
          client.listAutoApprovedPrivateLinkServicesByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            location: parsed.location,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "check_private_link_service_visibility_by_resource_group",
      description:
        "Checks whether the subscription is visible to private link service in the specified resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/checkPrivateLinkServiceVisibility",
      operationId: "PrivateLinkServices_CheckPrivateLinkServiceVisibilityByResourceGroup",
      inputSchema: checkVisibilityRgSchema,
      handler: (input) =>
        run(checkVisibilityRgSchema, input, async (parsed) =>
          client.checkPrivateLinkServiceVisibilityByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            location: parsed.location,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "list_private_link_services",
      description: "Gets all private link services in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices",
      operationId: "PrivateLinkServices_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.list({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "delete_private_link_service",
      description: "Deletes the specified private link service.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices/{serviceName}",
      operationId: "PrivateLinkServices_Delete",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed) =>
          client.delete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "get_private_link_service",
      description: "Gets the specified private link service by resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices/{serviceName}",
      operationId: "PrivateLinkServices_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
          client.get({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            apiVersion: parsed.apiVersion,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "create_or_update_private_link_service",
      description: "Creates or updates an private link service in the specified resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices/{serviceName}",
      operationId: "PrivateLinkServices_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) =>
          client.createOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "delete_private_endpoint_connection",
      description: "Delete private end point connection for a private link service in a subscription.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices/{serviceName}/privateEndpointConnections/{peConnectionName}",
      operationId: "PrivateLinkServices_DeletePrivateEndpointConnection",
      inputSchema: peConnectionSchema,
      handler: (input) =>
        run(peConnectionSchema, input, async (parsed) =>
          client.deletePrivateEndpointConnection({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            peConnectionName: parsed.peConnectionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "update_private_endpoint_connection",
      description:
        "Approve or reject private end point connection for a private link service in a subscription.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices/{serviceName}/privateEndpointConnections/{peConnectionName}",
      operationId: "PrivateLinkServices_UpdatePrivateEndpointConnection",
      inputSchema: updatePeConnectionSchema,
      handler: (input) =>
        run(updatePeConnectionSchema, input, async (parsed) =>
          client.updatePrivateEndpointConnection({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            peConnectionName: parsed.peConnectionName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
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
