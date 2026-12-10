import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type GetVpnSitesConfigurationRequest,
  type Resource,
  type TagsObject,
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

/** Semantic MCP server exposing every operation of the VirtualWAN API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualwan-2018-04-01-swagger";
const SERVER_VERSION = "2018-04-01";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The resource group name.");
const apiVersion = z.string().min(1).optional().describe("Client API version, defaults to 2018-04-01.");
const virtualHubName = z.string().min(1).describe("The name of the VirtualHub.");
const virtualWanName = z.string().min(1).describe("The name of the VirtualWAN.");
const gatewayName = z.string().min(1).describe("The name of the VPN gateway.");
const connectionName = z.string().min(1).describe("The name of the connection.");
const vpnSiteName = z.string().min(1).describe("The name of the VpnSite.");
const tagsBody = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags.") })
  .strict()
  .describe("Tags object for patch operations.");
const resourceBody = z.record(z.unknown()).describe("Azure resource payload.");
const vpnConfigurationBody = z
  .object({
    vpnSites: z
      .array(z.object({ id: z.string().optional() }).strict())
      .optional()
      .describe("List of resource-ids of the vpn-sites for which config is to be downloaded."),
    outputBlobSasUrl: z.string().optional().describe("The sas-url to download the configurations for vpn-sites."),
  })
  .strict();

const sub = { subscriptionId, apiVersion };
const group = { subscriptionId, resourceGroupName, apiVersion };

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(`Invalid input: ${parsed.error.issues.map((issue) => issue.message).join(", ")}`));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly invoke: (client: OrchidClient, input: z.infer<Schema>) => Promise<unknown>;
}

function makeTool<Schema extends z.ZodTypeAny>(client: OrchidClient, definition: ToolDefinition<Schema>): McpTool {
  const { inputSchema } = definition;
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema,
    handler: (input: unknown) => run(inputSchema, input, (parsed) => definition.invoke(client, parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tools: McpTool[] = [
    makeTool(client, {
      name: "virtual_hubs_list",
      description: "Lists all the VirtualHubs in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualHubs",
      operationId: "VirtualHubs_List",
      inputSchema: z.object(sub).strict(),
      invoke: (c, input) => c.virtualHubsList(input),
    }),
    makeTool(client, {
      name: "virtual_wans_list",
      description: "Lists all the VirtualWANs in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualWans",
      operationId: "VirtualWANs_List",
      inputSchema: z.object(sub).strict(),
      invoke: (c, input) => c.virtualWansList(input),
    }),
    makeTool(client, {
      name: "vpn_gateways_list",
      description: "Lists all the VpnGateways in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnGateways",
      operationId: "VpnGateways_List",
      inputSchema: z.object(sub).strict(),
      invoke: (c, input) => c.vpnGatewaysList(input),
    }),
    makeTool(client, {
      name: "vpn_sites_list",
      description: "Lists all the VpnSites in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnSites",
      operationId: "VpnSites_List",
      inputSchema: z.object(sub).strict(),
      invoke: (c, input) => c.vpnSitesList(input),
    }),
    makeTool(client, {
      name: "virtual_hubs_list_by_resource_group",
      description: "Lists all the VirtualHubs in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs",
      operationId: "VirtualHubs_ListByResourceGroup",
      inputSchema: z.object(group).strict(),
      invoke: (c, input) => c.virtualHubsListByResourceGroup(input),
    }),
    makeTool(client, {
      name: "virtual_hubs_delete",
      description: "Deletes a VirtualHub.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}",
      operationId: "VirtualHubs_Delete",
      inputSchema: z.object({ ...group, virtualHubName }).strict(),
      invoke: (c, input) => c.virtualHubsDelete(input),
    }),
    makeTool(client, {
      name: "virtual_hubs_get",
      description: "Retrieves the details of a VirtualHub.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}",
      operationId: "VirtualHubs_Get",
      inputSchema: z.object({ ...group, virtualHubName }).strict(),
      invoke: (c, input) => c.virtualHubsGet(input),
    }),
    makeTool(client, {
      name: "virtual_hubs_update_tags",
      description: "Updates VirtualHub tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}",
      operationId: "VirtualHubs_UpdateTags",
      inputSchema: z.object({ ...group, virtualHubName, body: tagsBody }).strict(),
      invoke: (c, input) => c.virtualHubsUpdateTags({ ...input, body: input.body as TagsObject }),
    }),
    makeTool(client, {
      name: "virtual_hubs_create_or_update",
      description: "Creates a VirtualHub resource if it doesn't exist else updates the existing VirtualHub.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}",
      operationId: "VirtualHubs_CreateOrUpdate",
      inputSchema: z.object({ ...group, virtualHubName, body: resourceBody }).strict(),
      invoke: (c, input) => c.virtualHubsCreateOrUpdate({ ...input, body: input.body as Resource }),
    }),
    makeTool(client, {
      name: "hub_virtual_network_connections_list",
      description: "Retrieves the details of all HubVirtualNetworkConnections.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections",
      operationId: "HubVirtualNetworkConnections_List",
      inputSchema: z.object({ ...group, virtualHubName }).strict(),
      invoke: (c, input) => c.hubVirtualNetworkConnectionsList(input),
    }),
    makeTool(client, {
      name: "hub_virtual_network_connections_get",
      description: "Retrieves the details of a HubVirtualNetworkConnection.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections/{connectionName}",
      operationId: "HubVirtualNetworkConnections_Get",
      inputSchema: z.object({ ...group, virtualHubName, connectionName }).strict(),
      invoke: (c, input) => c.hubVirtualNetworkConnectionsGet(input),
    }),
    makeTool(client, {
      name: "virtual_wans_list_by_resource_group",
      description: "Lists all the VirtualWANs in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans",
      operationId: "VirtualWANs_ListByResourceGroup",
      inputSchema: z.object(group).strict(),
      invoke: (c, input) => c.virtualWansListByResourceGroup(input),
    }),
    makeTool(client, {
      name: "virtual_wans_delete",
      description: "Deletes a VirtualWAN.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}",
      operationId: "VirtualWANs_Delete",
      inputSchema: z.object({ ...group, VirtualWANName: virtualWanName }).strict(),
      invoke: (c, input) => c.virtualWansDelete(input),
    }),
    makeTool(client, {
      name: "virtual_wans_get",
      description: "Retrieves the details of a VirtualWAN.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}",
      operationId: "VirtualWANs_Get",
      inputSchema: z.object({ ...group, VirtualWANName: virtualWanName }).strict(),
      invoke: (c, input) => c.virtualWansGet(input),
    }),
    makeTool(client, {
      name: "virtual_wans_update_tags",
      description: "Updates a VirtualWAN tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}",
      operationId: "VirtualWANs_UpdateTags",
      inputSchema: z.object({ ...group, VirtualWANName: virtualWanName, body: tagsBody }).strict(),
      invoke: (c, input) => c.virtualWansUpdateTags({ ...input, body: input.body as TagsObject }),
    }),
    makeTool(client, {
      name: "virtual_wans_create_or_update",
      description: "Creates a VirtualWAN resource if it doesn't exist else updates the existing VirtualWAN.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}",
      operationId: "VirtualWANs_CreateOrUpdate",
      inputSchema: z.object({ ...group, VirtualWANName: virtualWanName, body: resourceBody }).strict(),
      invoke: (c, input) => c.virtualWansCreateOrUpdate({ ...input, body: input.body as Resource }),
    }),
    makeTool(client, {
      name: "vpn_sites_configuration_download",
      description: "Gives the sas-url to download the configurations for vpn-sites in a resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWANName}/vpnConfiguration",
      operationId: "VpnSitesConfiguration_Download",
      inputSchema: z.object({ ...group, virtualWANName: virtualWanName, body: vpnConfigurationBody }).strict(),
      invoke: (c, input) =>
        c.vpnSitesConfigurationDownload({ ...input, body: input.body as GetVpnSitesConfigurationRequest }),
    }),
    makeTool(client, {
      name: "vpn_gateways_list_by_resource_group",
      description: "Lists all the VpnGateways in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways",
      operationId: "VpnGateways_ListByResourceGroup",
      inputSchema: z.object(group).strict(),
      invoke: (c, input) => c.vpnGatewaysListByResourceGroup(input),
    }),
    makeTool(client, {
      name: "vpn_gateways_delete",
      description: "Deletes a virtual wan vpn gateway.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}",
      operationId: "VpnGateways_Delete",
      inputSchema: z.object({ ...group, gatewayName }).strict(),
      invoke: (c, input) => c.vpnGatewaysDelete(input),
    }),
    makeTool(client, {
      name: "vpn_gateways_get",
      description: "Retrieves the details of a virtual wan vpn gateway.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}",
      operationId: "VpnGateways_Get",
      inputSchema: z.object({ ...group, gatewayName }).strict(),
      invoke: (c, input) => c.vpnGatewaysGet(input),
    }),
    makeTool(client, {
      name: "vpn_gateways_update_tags",
      description: "Updates virtual wan vpn gateway tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}",
      operationId: "VpnGateways_UpdateTags",
      inputSchema: z.object({ ...group, gatewayName, body: tagsBody }).strict(),
      invoke: (c, input) => c.vpnGatewaysUpdateTags({ ...input, body: input.body as TagsObject }),
    }),
    makeTool(client, {
      name: "vpn_gateways_create_or_update",
      description: "Creates a virtual wan vpn gateway if it doesn't exist else updates the existing gateway.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}",
      operationId: "VpnGateways_CreateOrUpdate",
      inputSchema: z.object({ ...group, gatewayName, body: resourceBody }).strict(),
      invoke: (c, input) => c.vpnGatewaysCreateOrUpdate({ ...input, body: input.body as Resource }),
    }),
    makeTool(client, {
      name: "vpn_connections_list_by_vpn_gateway",
      description: "Retrieves all vpn connections for a particular virtual wan vpn gateway.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections",
      operationId: "VpnConnections_ListByVpnGateway",
      inputSchema: z.object({ ...group, gatewayName }).strict(),
      invoke: (c, input) => c.vpnConnectionsListByVpnGateway(input),
    }),
    makeTool(client, {
      name: "vpn_connections_delete",
      description: "Deletes a vpn connection.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}",
      operationId: "VpnConnections_Delete",
      inputSchema: z.object({ ...group, gatewayName, connectionName }).strict(),
      invoke: (c, input) => c.vpnConnectionsDelete(input),
    }),
    makeTool(client, {
      name: "vpn_connections_get",
      description: "Retrieves the details of a vpn connection.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}",
      operationId: "VpnConnections_Get",
      inputSchema: z.object({ ...group, gatewayName, connectionName }).strict(),
      invoke: (c, input) => c.vpnConnectionsGet(input),
    }),
    makeTool(client, {
      name: "vpn_connections_create_or_update",
      description: "Creates a vpn connection to a scalable vpn gateway if it doesn't exist else updates the existing connection.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}",
      operationId: "VpnConnections_CreateOrUpdate",
      inputSchema: z.object({ ...group, gatewayName, connectionName, body: resourceBody }).strict(),
      invoke: (c, input) => c.vpnConnectionsCreateOrUpdate({ ...input, body: input.body as Resource }),
    }),
    makeTool(client, {
      name: "vpn_sites_list_by_resource_group",
      description: "Lists all the vpnSites in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites",
      operationId: "VpnSites_ListByResourceGroup",
      inputSchema: z.object(group).strict(),
      invoke: (c, input) => c.vpnSitesListByResourceGroup(input),
    }),
    makeTool(client, {
      name: "vpn_sites_delete",
      description: "Deletes a VpnSite.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}",
      operationId: "VpnSites_Delete",
      inputSchema: z.object({ ...group, vpnSiteName }).strict(),
      invoke: (c, input) => c.vpnSitesDelete(input),
    }),
    makeTool(client, {
      name: "vpn_sites_get",
      description: "Retrieves the details of a VPN site.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}",
      operationId: "VpnSites_Get",
      inputSchema: z.object({ ...group, vpnSiteName }).strict(),
      invoke: (c, input) => c.vpnSitesGet(input),
    }),
    makeTool(client, {
      name: "vpn_sites_update_tags",
      description: "Updates VpnSite tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}",
      operationId: "VpnSites_UpdateTags",
      inputSchema: z.object({ ...group, vpnSiteName, body: tagsBody }).strict(),
      invoke: (c, input) => c.vpnSitesUpdateTags({ ...input, body: input.body as TagsObject }),
    }),
    makeTool(client, {
      name: "vpn_sites_create_or_update",
      description: "Creates a VpnSite resource if it doesn't exist else updates the existing VpnSite.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}",
      operationId: "VpnSites_CreateOrUpdate",
      inputSchema: z.object({ ...group, vpnSiteName, body: resourceBody }).strict(),
      invoke: (c, input) => c.vpnSitesCreateOrUpdate({ ...input, body: input.body as Resource }),
    }),
  ];
  return tools;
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
