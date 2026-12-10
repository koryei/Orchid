import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AutoApprovedPrivateLinkServicesResult,
  type CheckPrivateLinkServiceVisibilityRequest,
  type ClientOptions,
  type PrivateEndpointConnection,
  type PrivateLinkService,
  type PrivateLinkServiceListResult,
  type PrivateLinkServiceVisibility,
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

/** Semantic MCP server exposing every operation of the Azure Private Link Service management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-privatelinkservice-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network";
const RESOURCE_GROUP_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const SERVICES_BASE = `${RESOURCE_GROUP_BASE}/privateLinkServices`;
const SERVICE_BASE = `${SERVICES_BASE}/{serviceName}`;
const CONNECTION_BASE = `${SERVICE_BASE}/privateEndpointConnections/{peConnectionName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The Microsoft Azure subscription ID");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const locationSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9]+$/)
  .describe("The location of the domain name, for example westus");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-zA-Z0-9._-]+$/)
  .describe("The name of the private link service");

const peConnectionNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-zA-Z0-9._-]+$/)
  .describe("The name of the private endpoint connection");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-06-01)");

const expandSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Expands referenced resources");

const subscriptionLocationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupLocationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    location: locationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const serviceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const getServiceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    peConnectionName: peConnectionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const visibilityRequestSchema = z
  .object({
    privateLinkServiceAlias: z
      .string()
      .min(1)
      .optional()
      .describe("The alias of the private link service"),
  })
  .strict();

const checkVisibilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    parameters: visibilityRequestSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const checkVisibilityByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    location: locationSchema,
    parameters: visibilityRequestSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionStateSchema = z
  .object({
    actionsRequired: z.string().optional(),
    description: z.string().optional(),
    status: z.string().min(1).optional().describe("Approved, Rejected or Removed"),
  })
  .strict();

const privateEndpointSchema = z
  .object({
    id: z.string().min(1).optional(),
    location: z.string().min(1).optional(),
    name: z.string().min(1).optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().min(1).optional(),
    etag: z.string().min(1).optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .strict();

const connectionPropertiesSchema = z
  .object({
    privateEndpoint: privateEndpointSchema.optional(),
    privateLinkServiceConnectionState: connectionStateSchema.optional(),
    provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
  })
  .strict();

const connectionBodySchema = z
  .object({
    id: z.string().min(1).optional(),
    name: z.string().min(1).optional(),
    type: z.string().min(1).optional(),
    etag: z.string().min(1).optional(),
    properties: connectionPropertiesSchema.optional(),
  })
  .strict();

const updateConnectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    peConnectionName: peConnectionNameSchema,
    parameters: connectionBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subnetSchema = z
  .object({
    id: z.string().min(1).optional(),
    name: z.string().min(1).optional(),
    etag: z.string().min(1).optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .strict();

const ipConfigurationPropertiesSchema = z
  .object({
    primary: z.boolean().optional(),
    privateIPAddress: z.string().min(1).optional(),
    privateIPAddressVersion: z.enum(["IPv4", "IPv6"]).optional(),
    privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
    provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
    subnet: subnetSchema.optional(),
  })
  .strict();

const ipConfigurationSchema = z
  .object({
    id: z.string().min(1).optional(),
    name: z.string().min(1).optional(),
    type: z.string().min(1).optional(),
    etag: z.string().min(1).optional(),
    properties: ipConfigurationPropertiesSchema.optional(),
  })
  .strict();

const frontendIpConfigurationSchema = z
  .object({
    id: z.string().min(1).optional(),
    name: z.string().min(1).optional(),
    type: z.string().min(1).optional(),
    etag: z.string().min(1).optional(),
    zones: z.array(z.string()).optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .strict();

const networkInterfaceSchema = z
  .object({
    id: z.string().min(1).optional(),
    location: z.string().min(1).optional(),
    name: z.string().min(1).optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().min(1).optional(),
    etag: z.string().min(1).optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .strict();

const resourceSetSchema = z
  .object({
    subscriptions: z.array(z.string().min(1)).optional().describe("The list of subscriptions"),
  })
  .strict();

const servicePropertiesSchema = z
  .object({
    alias: z.string().min(1).optional(),
    autoApproval: resourceSetSchema.optional(),
    fqdns: z.array(z.string().min(1)).optional(),
    ipConfigurations: z.array(ipConfigurationSchema).optional(),
    loadBalancerFrontendIpConfigurations: z.array(frontendIpConfigurationSchema).optional(),
    networkInterfaces: z.array(networkInterfaceSchema).optional(),
    privateEndpointConnections: z.array(connectionBodySchema).optional(),
    provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
    visibility: resourceSetSchema.optional(),
  })
  .strict();

const serviceBodySchema = z
  .object({
    id: z.string().min(1).optional(),
    location: z.string().min(1).optional().describe("Resource location"),
    name: z.string().min(1).optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().min(1).optional(),
    etag: z.string().min(1).optional(),
    properties: servicePropertiesSchema.optional(),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    parameters: serviceBodySchema,
    apiVersion: apiVersionSchema,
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
      name: "private_link_services_list_auto_approved",
      description:
        "Returns all of the private link service ids that can be linked to a Private Endpoint with auto approval in this subscription in this region.",
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/locations/{location}/autoApprovedPrivateLinkServices`,
      operationId: "PrivateLinkServices_ListAutoApprovedPrivateLinkServices",
      inputSchema: subscriptionLocationSchema,
      handler: (input) =>
        run(subscriptionLocationSchema, input, async (parsed): Promise<AutoApprovedPrivateLinkServicesResult> =>
          client.listAutoApprovedPrivateLinkServices(parsed.location, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "private_link_services_check_visibility",
      description: "Checks whether the subscription is visible to private link service.",
      method: "POST",
      path: `${SUBSCRIPTION_BASE}/locations/{location}/checkPrivateLinkServiceVisibility`,
      operationId: "PrivateLinkServices_CheckPrivateLinkServiceVisibility",
      inputSchema: checkVisibilitySchema,
      handler: (input) =>
        run(checkVisibilitySchema, input, async (parsed): Promise<PrivateLinkServiceVisibility> => {
          const body: CheckPrivateLinkServiceVisibilityRequest = parsed.parameters;
          return client.checkPrivateLinkServiceVisibility(parsed.location, body, {
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "private_link_services_list_by_subscription",
      description: "Gets all private link services in a subscription.",
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/privateLinkServices`,
      operationId: "PrivateLinkServices_ListBySubscription",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<PrivateLinkServiceListResult> =>
          client.listBySubscription({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "private_link_services_list_auto_approved_by_resource_group",
      description:
        "Returns all of the private link service ids that can be linked to a Private Endpoint with auto approval in this resource group in this region.",
      method: "GET",
      path: `${RESOURCE_GROUP_BASE}/locations/{location}/autoApprovedPrivateLinkServices`,
      operationId: "PrivateLinkServices_ListAutoApprovedPrivateLinkServicesByResourceGroup",
      inputSchema: resourceGroupLocationSchema,
      handler: (input) =>
        run(resourceGroupLocationSchema, input, async (parsed): Promise<AutoApprovedPrivateLinkServicesResult> =>
          client.listAutoApprovedPrivateLinkServicesByResourceGroup(parsed.resourceGroupName, parsed.location, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "private_link_services_check_visibility_by_resource_group",
      description: "Checks whether the subscription is visible to private link service in the resource group.",
      method: "POST",
      path: `${RESOURCE_GROUP_BASE}/locations/{location}/checkPrivateLinkServiceVisibility`,
      operationId: "PrivateLinkServices_CheckPrivateLinkServiceVisibilityByResourceGroup",
      inputSchema: checkVisibilityByResourceGroupSchema,
      handler: (input) =>
        run(
          checkVisibilityByResourceGroupSchema,
          input,
          async (parsed): Promise<PrivateLinkServiceVisibility> => {
            const body: CheckPrivateLinkServiceVisibilityRequest = parsed.parameters;
            return client.checkPrivateLinkServiceVisibilityByResourceGroup(
              parsed.resourceGroupName,
              parsed.location,
              body,
              { apiVersion: parsed.apiVersion }
            );
          }
        ),
    },
    {
      name: "private_link_services_list",
      description: "Gets all private link services in a resource group.",
      method: "GET",
      path: SERVICES_BASE,
      operationId: "PrivateLinkServices_List",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<PrivateLinkServiceListResult> =>
          client.list(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "private_link_services_get",
      description: "Gets the specified private link service by resource group.",
      method: "GET",
      path: SERVICE_BASE,
      operationId: "PrivateLinkServices_Get",
      inputSchema: getServiceSchema,
      handler: (input) =>
        run(getServiceSchema, input, async (parsed): Promise<PrivateLinkService> =>
          client.get(
            { resourceGroupName: parsed.resourceGroupName, serviceName: parsed.serviceName },
            parsed.expand,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "private_link_services_create_or_update",
      description: "Creates or updates a private link service in the specified resource group (long running).",
      method: "PUT",
      path: SERVICE_BASE,
      operationId: "PrivateLinkServices_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<PrivateLinkService> => {
          const body: PrivateLinkService = parsed.parameters;
          return client.createOrUpdate(
            { resourceGroupName: parsed.resourceGroupName, serviceName: parsed.serviceName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "private_link_services_delete",
      description: "Deletes the specified private link service (long running).",
      method: "DELETE",
      path: SERVICE_BASE,
      operationId: "PrivateLinkServices_Delete",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<null> => {
          await client.remove(
            { resourceGroupName: parsed.resourceGroupName, serviceName: parsed.serviceName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "private_link_services_update_private_endpoint_connection",
      description: "Approve or reject a private end point connection for a private link service.",
      method: "PUT",
      path: CONNECTION_BASE,
      operationId: "PrivateLinkServices_UpdatePrivateEndpointConnection",
      inputSchema: updateConnectionSchema,
      handler: (input) =>
        run(updateConnectionSchema, input, async (parsed): Promise<PrivateEndpointConnection> => {
          const body: PrivateEndpointConnection = parsed.parameters;
          return client.updatePrivateEndpointConnection(
            {
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              peConnectionName: parsed.peConnectionName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "private_link_services_delete_private_endpoint_connection",
      description: "Delete a private end point connection for a private link service (long running).",
      method: "DELETE",
      path: CONNECTION_BASE,
      operationId: "PrivateLinkServices_DeletePrivateEndpointConnection",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<null> => {
          await client.deletePrivateEndpointConnection(
            {
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              peConnectionName: parsed.peConnectionName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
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

export type { ClientOptions };
