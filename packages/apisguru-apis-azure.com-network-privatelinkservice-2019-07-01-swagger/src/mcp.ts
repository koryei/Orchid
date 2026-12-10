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

/** Semantic MCP server exposing every operation of the Private Link Service API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-privatelinkservice-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const P = {
  autoApprovedSubscription:
    "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/autoApprovedPrivateLinkServices",
  checkVisibilitySubscription:
    "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/checkPrivateLinkServiceVisibility",
  listBySubscription: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/privateLinkServices",
  autoApprovedResourceGroup:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/autoApprovedPrivateLinkServices",
  checkVisibilityResourceGroup:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/checkPrivateLinkServiceVisibility",
  list: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices",
  service:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices/{serviceName}",
  connection:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices/{serviceName}/privateEndpointConnections/{peConnectionName}",
} as const;

const subscriptionId = z.string().min(1).describe("The Azure subscription id used in every service call");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const location = z.string().min(1).describe("The location of the domain name, e.g. westus");
const serviceName = z.string().min(1).describe("The name of the private link service");
const peConnectionName = z.string().min(1).describe("The name of the private endpoint connection");

const visibilityBody = z
  .object({
    privateLinkServiceAlias: z.string().optional().describe("The alias of the private link service"),
  })
  .strict()
  .describe("The request body of the CheckPrivateLinkServiceVisibility API call");

const connectionState = z
  .object({
    actionsRequired: z.string().optional(),
    description: z.string().optional(),
    status: z.string().optional().describe("Approved, Rejected or Removed"),
  })
  .strict();

const privateEndpointConnection = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        privateEndpoint: z.object({ id: z.string().optional() }).strict().optional(),
        privateLinkServiceConnectionState: connectionState.optional(),
        provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const resourceSet = z.object({ subscriptions: z.array(z.string()).optional() }).strict();

const privateLinkService = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        alias: z.string().optional(),
        autoApproval: resourceSet.optional(),
        fqdns: z.array(z.string()).optional(),
        ipConfigurations: z
          .array(
            z
              .object({
                id: z.string().optional(),
                name: z.string().optional(),
                properties: z
                  .object({
                    privateIPAddress: z.string().optional(),
                    privateIPAddressVersion: z.enum(["IPv4", "IPv6"]).optional(),
                    privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
                    primary: z.boolean().optional(),
                    subnet: z.object({ id: z.string().optional() }).strict().optional(),
                  })
                  .strict()
                  .optional(),
              })
              .strict()
          )
          .optional(),
        loadBalancerFrontendIpConfigurations: z.array(z.object({ id: z.string().optional() }).strict()).optional(),
        privateEndpointConnections: z.array(privateEndpointConnection).optional(),
        visibility: resourceSet.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const subscriptionOnly = z.object({ subscriptionId }).strict();
const locationOnly = z.object({ subscriptionId, location }).strict();
const resourceGroupOnly = z.object({ subscriptionId, resourceGroupName }).strict();
const resourceGroupLocation = z.object({ subscriptionId, resourceGroupName, location }).strict();
const servicePath = z.object({ subscriptionId, resourceGroupName, serviceName }).strict();
const connectionPath = z
  .object({ subscriptionId, resourceGroupName, serviceName, peConnectionName })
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
      name: "private_link_services_list_auto_approved_private_link_services",
      description:
        "Returns all of the private link service ids that can be linked to a Private Endpoint with auto approved in this subscription in this region.",
      method: "GET",
      path: P.autoApprovedSubscription,
      operationId: "PrivateLinkServices_ListAutoApprovedPrivateLinkServices",
      inputSchema: locationOnly,
      handler: (input) =>
        run(locationOnly, input, (parsed): Promise<AutoApprovedPrivateLinkServicesResult> =>
          client.listAutoApprovedPrivateLinkServices(parsed)
        ),
    },
    {
      name: "private_link_services_check_private_link_service_visibility",
      description: "Checks whether the subscription is visible to private link service.",
      method: "POST",
      path: P.checkVisibilitySubscription,
      operationId: "PrivateLinkServices_CheckPrivateLinkServiceVisibility",
      inputSchema: z.object({ subscriptionId, location, body: visibilityBody }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, location, body: visibilityBody }).strict(),
          input,
          (parsed): Promise<PrivateLinkServiceVisibility> =>
            client.checkPrivateLinkServiceVisibility({
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
              body: parsed.body as CheckPrivateLinkServiceVisibilityRequest,
            })
        ),
    },
    {
      name: "private_link_services_list_by_subscription",
      description: "Gets all private link service in a subscription.",
      method: "GET",
      path: P.listBySubscription,
      operationId: "PrivateLinkServices_ListBySubscription",
      inputSchema: subscriptionOnly,
      handler: (input) =>
        run(subscriptionOnly, input, (parsed): Promise<PrivateLinkServiceListResult> =>
          client.listBySubscription(parsed)
        ),
    },
    {
      name: "private_link_services_list_auto_approved_private_link_services_by_resource_group",
      description:
        "Returns all of the private link service ids that can be linked to a Private Endpoint with auto approved in this subscription in this region.",
      method: "GET",
      path: P.autoApprovedResourceGroup,
      operationId: "PrivateLinkServices_ListAutoApprovedPrivateLinkServicesByResourceGroup",
      inputSchema: resourceGroupLocation,
      handler: (input) =>
        run(resourceGroupLocation, input, (parsed): Promise<AutoApprovedPrivateLinkServicesResult> =>
          client.listAutoApprovedPrivateLinkServicesByResourceGroup(parsed)
        ),
    },
    {
      name: "private_link_services_check_private_link_service_visibility_by_resource_group",
      description:
        "Checks whether the subscription is visible to private link service in the specified resource group.",
      method: "POST",
      path: P.checkVisibilityResourceGroup,
      operationId: "PrivateLinkServices_CheckPrivateLinkServiceVisibilityByResourceGroup",
      inputSchema: z.object({ subscriptionId, resourceGroupName, location, body: visibilityBody }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, location, body: visibilityBody }).strict(),
          input,
          (parsed): Promise<PrivateLinkServiceVisibility> =>
            client.checkPrivateLinkServiceVisibilityByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              location: parsed.location,
              body: parsed.body as CheckPrivateLinkServiceVisibilityRequest,
            })
        ),
    },
    {
      name: "private_link_services_list",
      description: "Gets all private link services in a resource group.",
      method: "GET",
      path: P.list,
      operationId: "PrivateLinkServices_List",
      inputSchema: resourceGroupOnly,
      handler: (input) =>
        run(resourceGroupOnly, input, (parsed): Promise<PrivateLinkServiceListResult> => client.list(parsed)),
    },
    {
      name: "private_link_services_delete",
      description: "Deletes the specified private link service.",
      method: "DELETE",
      path: P.service,
      operationId: "PrivateLinkServices_Delete",
      inputSchema: servicePath,
      handler: (input) =>
        run(servicePath, input, async (parsed): Promise<undefined> => {
          await client.delete(parsed);
          return undefined;
        }),
    },
    {
      name: "private_link_services_get",
      description: "Gets the specified private link service by resource group.",
      method: "GET",
      path: P.service,
      operationId: "PrivateLinkServices_Get",
      inputSchema: z.object({ subscriptionId, resourceGroupName, serviceName, expand: z.string().optional() }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, serviceName, expand: z.string().optional() }).strict(),
          input,
          (parsed): Promise<PrivateLinkService> => client.get(parsed)
        ),
    },
    {
      name: "private_link_services_create_or_update",
      description: "Creates or updates an private link service in the specified resource group.",
      method: "PUT",
      path: P.service,
      operationId: "PrivateLinkServices_CreateOrUpdate",
      inputSchema: z.object({ subscriptionId, resourceGroupName, serviceName, body: privateLinkService }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, serviceName, body: privateLinkService }).strict(),
          input,
          (parsed): Promise<PrivateLinkService> =>
            client.createOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              body: parsed.body as PrivateLinkService,
            })
        ),
    },
    {
      name: "private_link_services_delete_private_endpoint_connection",
      description: "Delete private end point connection for a private link service in a subscription.",
      method: "DELETE",
      path: P.connection,
      operationId: "PrivateLinkServices_DeletePrivateEndpointConnection",
      inputSchema: connectionPath,
      handler: (input) =>
        run(connectionPath, input, async (parsed): Promise<undefined> => {
          await client.deletePrivateEndpointConnection(parsed);
          return undefined;
        }),
    },
    {
      name: "private_link_services_update_private_endpoint_connection",
      description: "Approve or reject private end point connection for a private link service in a subscription.",
      method: "PUT",
      path: P.connection,
      operationId: "PrivateLinkServices_UpdatePrivateEndpointConnection",
      inputSchema: z
        .object({ subscriptionId, resourceGroupName, serviceName, peConnectionName, body: privateEndpointConnection })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              serviceName,
              peConnectionName,
              body: privateEndpointConnection,
            })
            .strict(),
          input,
          (parsed): Promise<PrivateEndpointConnection> =>
            client.updatePrivateEndpointConnection({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              peConnectionName: parsed.peConnectionName,
              body: parsed.body as PrivateEndpointConnection,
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
