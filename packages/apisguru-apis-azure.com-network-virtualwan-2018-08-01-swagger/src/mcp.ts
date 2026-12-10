import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type EndpointSpec, type OperationId } from "./client";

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

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualwan-2018-08-01-swagger";
const SERVER_VERSION = "2018-08-01";

const ENDPOINT_BY_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter (default 2018-08-01)");

const subscriptionId = z.string().min(1).describe("The Azure subscription id");
const resourceGroupName = z.string().min(1).describe("The resource group name");

const resourceSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    etag: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .passthrough()
  .describe("Azure resource payload");

const tagsObjectSchema = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags") })
  .strict()
  .describe("Tags object for patch operations");

const vpnProfileParametersSchema = z
  .object({
    authenticationMethod: z
      .enum(["EAPTLS", "EAPMSCHAPv2"])
      .optional()
      .describe("VPN client authentication method"),
  })
  .strict()
  .describe("VPN client parameters for package generation");

const vpnSitesConfigurationRequestSchema = z
  .object({
    vpnSites: z.array(z.string()).optional().describe("Resource ids of the vpn-sites"),
    outputBlobSasUrl: z.string().optional().describe("Sas-url to download the configurations"),
  })
  .strict()
  .describe("List of Vpn-Sites to download configuration for");

const subBase = z.object({ subscriptionId, apiVersion });
const rgBase = subBase.extend({ resourceGroupName });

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

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly operationId: OperationId;
  readonly inputSchema: Schema;
  readonly run: (client: OrchidClient, input: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(
  client: OrchidClient,
  definition: ToolDefinition<Schema>
): McpTool<Schema> {
  const endpoint = ENDPOINT_BY_ID.get(definition.operationId);
  if (!endpoint) {
    throw new Error(`Unknown operation id: ${definition.operationId}`);
  }
  return {
    name: definition.name,
    description: definition.description,
    method: endpoint.method,
    path: endpoint.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: (input) =>
      run(definition.inputSchema, input, (parsed) => definition.run(client, parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool(client, {
      name: "p2s_vpn_gateways_list",
      description:
        "Lists all the P2SVpnGateways in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/p2svpnGateways).",
      operationId: "P2sVpnGateways_List",
      inputSchema: subBase.strict(),
      run: (c, input) => c.p2sVpnGatewaysList(input),
    }),
    defineTool(client, {
      name: "virtual_hubs_list",
      description:
        "Lists all the VirtualHubs in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualHubs).",
      operationId: "VirtualHubs_List",
      inputSchema: subBase.strict(),
      run: (c, input) => c.virtualHubsList(input),
    }),
    defineTool(client, {
      name: "virtual_wans_list",
      description:
        "Lists all the VirtualWANs in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualWans).",
      operationId: "VirtualWans_List",
      inputSchema: subBase.strict(),
      run: (c, input) => c.virtualWansList(input),
    }),
    defineTool(client, {
      name: "vpn_gateways_list",
      description:
        "Lists all the VpnGateways in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnGateways).",
      operationId: "VpnGateways_List",
      inputSchema: subBase.strict(),
      run: (c, input) => c.vpnGatewaysList(input),
    }),
    defineTool(client, {
      name: "vpn_sites_list",
      description:
        "Lists all the VpnSites in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnSites).",
      operationId: "VpnSites_List",
      inputSchema: subBase.strict(),
      run: (c, input) => c.vpnSitesList(input),
    }),
    defineTool(client, {
      name: "p2s_vpn_gateways_list_by_resource_group",
      description: "Lists all the P2SVpnGateways in a resource group.",
      operationId: "P2sVpnGateways_ListByResourceGroup",
      inputSchema: rgBase.strict(),
      run: (c, input) => c.p2sVpnGatewaysListByResourceGroup(input),
    }),
    defineTool(client, {
      name: "p2s_vpn_gateways_delete",
      description: "Deletes a virtual wan p2s vpn gateway.",
      operationId: "P2sVpnGateways_Delete",
      inputSchema: rgBase.extend({ gatewayName: z.string().min(1) }).strict(),
      run: (c, input) => c.p2sVpnGatewaysDelete(input),
    }),
    defineTool(client, {
      name: "p2s_vpn_gateways_get",
      description: "Retrieves the details of a virtual wan p2s vpn gateway.",
      operationId: "P2sVpnGateways_Get",
      inputSchema: rgBase.extend({ gatewayName: z.string().min(1) }).strict(),
      run: (c, input) => c.p2sVpnGatewaysGet(input),
    }),
    defineTool(client, {
      name: "p2s_vpn_gateways_update_tags",
      description: "Updates virtual wan p2s vpn gateway tags.",
      operationId: "P2sVpnGateways_UpdateTags",
      inputSchema: rgBase
        .extend({ gatewayName: z.string().min(1), body: tagsObjectSchema })
        .strict(),
      run: (c, input) => c.p2sVpnGatewaysUpdateTags(input, input.body),
    }),
    defineTool(client, {
      name: "p2s_vpn_gateways_create_or_update",
      description: "Creates a virtual wan p2s vpn gateway if it does not exist else updates it.",
      operationId: "P2sVpnGateways_CreateOrUpdate",
      inputSchema: rgBase
        .extend({ gatewayName: z.string().min(1), body: resourceSchema })
        .strict(),
      run: (c, input) => c.p2sVpnGatewaysCreateOrUpdate(input, input.body),
    }),
    defineTool(client, {
      name: "p2s_vpn_gateways_generate_vpn_profile",
      description:
        "Generates a VPN profile for P2S clients of the P2SVpnGateway in the specified resource group.",
      operationId: "P2sVpnGateways_GenerateVpnProfile",
      inputSchema: rgBase
        .extend({ gatewayName: z.string().min(1), body: vpnProfileParametersSchema })
        .strict(),
      run: (c, input) => c.p2sVpnGatewaysGenerateVpnProfile(input, input.body),
    }),
    defineTool(client, {
      name: "virtual_hubs_list_by_resource_group",
      description: "Lists all the VirtualHubs in a resource group.",
      operationId: "VirtualHubs_ListByResourceGroup",
      inputSchema: rgBase.strict(),
      run: (c, input) => c.virtualHubsListByResourceGroup(input),
    }),
    defineTool(client, {
      name: "virtual_hubs_delete",
      description: "Deletes a VirtualHub.",
      operationId: "VirtualHubs_Delete",
      inputSchema: rgBase.extend({ virtualHubName: z.string().min(1) }).strict(),
      run: (c, input) => c.virtualHubsDelete(input),
    }),
    defineTool(client, {
      name: "virtual_hubs_get",
      description: "Retrieves the details of a VirtualHub.",
      operationId: "VirtualHubs_Get",
      inputSchema: rgBase.extend({ virtualHubName: z.string().min(1) }).strict(),
      run: (c, input) => c.virtualHubsGet(input),
    }),
    defineTool(client, {
      name: "virtual_hubs_update_tags",
      description: "Updates VirtualHub tags.",
      operationId: "VirtualHubs_UpdateTags",
      inputSchema: rgBase
        .extend({ virtualHubName: z.string().min(1), body: tagsObjectSchema })
        .strict(),
      run: (c, input) => c.virtualHubsUpdateTags(input, input.body),
    }),
    defineTool(client, {
      name: "virtual_hubs_create_or_update",
      description: "Creates a VirtualHub resource if it does not exist else updates it.",
      operationId: "VirtualHubs_CreateOrUpdate",
      inputSchema: rgBase
        .extend({ virtualHubName: z.string().min(1), body: resourceSchema })
        .strict(),
      run: (c, input) => c.virtualHubsCreateOrUpdate(input, input.body),
    }),
    defineTool(client, {
      name: "hub_virtual_network_connections_list",
      description: "Retrieves the details of all HubVirtualNetworkConnections.",
      operationId: "HubVirtualNetworkConnections_List",
      inputSchema: rgBase.extend({ virtualHubName: z.string().min(1) }).strict(),
      run: (c, input) => c.hubVirtualNetworkConnectionsList(input),
    }),
    defineTool(client, {
      name: "hub_virtual_network_connections_get",
      description: "Retrieves the details of a HubVirtualNetworkConnection.",
      operationId: "HubVirtualNetworkConnections_Get",
      inputSchema: rgBase
        .extend({ virtualHubName: z.string().min(1), connectionName: z.string().min(1) })
        .strict(),
      run: (c, input) => c.hubVirtualNetworkConnectionsGet(input),
    }),
    defineTool(client, {
      name: "virtual_wans_list_by_resource_group",
      description: "Lists all the VirtualWANs in a resource group.",
      operationId: "VirtualWans_ListByResourceGroup",
      inputSchema: rgBase.strict(),
      run: (c, input) => c.virtualWansListByResourceGroup(input),
    }),
    defineTool(client, {
      name: "virtual_wans_delete",
      description: "Deletes a VirtualWAN.",
      operationId: "VirtualWans_Delete",
      inputSchema: rgBase.extend({ virtualWANName: z.string().min(1) }).strict(),
      run: (c, input) => c.virtualWansDelete(input),
    }),
    defineTool(client, {
      name: "virtual_wans_get",
      description: "Retrieves the details of a VirtualWAN.",
      operationId: "VirtualWans_Get",
      inputSchema: rgBase.extend({ virtualWANName: z.string().min(1) }).strict(),
      run: (c, input) => c.virtualWansGet(input),
    }),
    defineTool(client, {
      name: "virtual_wans_update_tags",
      description: "Updates VirtualWAN tags.",
      operationId: "VirtualWans_UpdateTags",
      inputSchema: rgBase
        .extend({ virtualWANName: z.string().min(1), body: tagsObjectSchema })
        .strict(),
      run: (c, input) => c.virtualWansUpdateTags(input, input.body),
    }),
    defineTool(client, {
      name: "virtual_wans_create_or_update",
      description: "Creates a VirtualWAN resource if it does not exist else updates it.",
      operationId: "VirtualWans_CreateOrUpdate",
      inputSchema: rgBase
        .extend({ virtualWANName: z.string().min(1), body: resourceSchema })
        .strict(),
      run: (c, input) => c.virtualWansCreateOrUpdate(input, input.body),
    }),
    defineTool(client, {
      name: "supported_security_providers",
      description: "Gives the supported security providers for the virtual wan.",
      operationId: "SupportedSecurityProviders",
      inputSchema: rgBase.extend({ virtualWANName: z.string().min(1) }).strict(),
      run: (c, input) => c.supportedSecurityProviders(input),
    }),
    defineTool(client, {
      name: "vpn_sites_configuration_download",
      description:
        "Gives the sas-url to download the configurations for vpn-sites in a resource group.",
      operationId: "VpnSitesConfiguration_Download",
      inputSchema: rgBase
        .extend({
          virtualWANName: z.string().min(1),
          body: vpnSitesConfigurationRequestSchema,
        })
        .strict(),
      run: (c, input) => c.vpnSitesConfigurationDownload(input, input.body),
    }),
    defineTool(client, {
      name: "p2s_vpn_server_configurations_list_by_virtual_wan",
      description: "Retrieves all P2SVpnServerConfigurations for a particular VirtualWan.",
      operationId: "P2sVpnServerConfigurations_ListByVirtualWan",
      inputSchema: rgBase.extend({ virtualWanName: z.string().min(1) }).strict(),
      run: (c, input) => c.p2sVpnServerConfigurationsListByVirtualWan(input),
    }),
    defineTool(client, {
      name: "p2s_vpn_server_configurations_delete",
      description: "Deletes a P2SVpnServerConfiguration.",
      operationId: "P2sVpnServerConfigurations_Delete",
      inputSchema: rgBase
        .extend({
          virtualWanName: z.string().min(1),
          p2SVpnServerConfigurationName: z.string().min(1),
        })
        .strict(),
      run: (c, input) => c.p2sVpnServerConfigurationsDelete(input),
    }),
    defineTool(client, {
      name: "p2s_vpn_server_configurations_get",
      description: "Retrieves the details of a P2SVpnServerConfiguration.",
      operationId: "P2sVpnServerConfigurations_Get",
      inputSchema: rgBase
        .extend({
          virtualWanName: z.string().min(1),
          p2SVpnServerConfigurationName: z.string().min(1),
        })
        .strict(),
      run: (c, input) => c.p2sVpnServerConfigurationsGet(input),
    }),
    defineTool(client, {
      name: "p2s_vpn_server_configurations_create_or_update",
      description:
        "Creates a P2SVpnServerConfiguration to associate with a VirtualWan if it does not exist else updates it.",
      operationId: "P2sVpnServerConfigurations_CreateOrUpdate",
      inputSchema: rgBase
        .extend({
          virtualWanName: z.string().min(1),
          p2SVpnServerConfigurationName: z.string().min(1),
          body: resourceSchema,
        })
        .strict(),
      run: (c, input) => c.p2sVpnServerConfigurationsCreateOrUpdate(input, input.body),
    }),
    defineTool(client, {
      name: "vpn_gateways_list_by_resource_group",
      description: "Lists all the VpnGateways in a resource group.",
      operationId: "VpnGateways_ListByResourceGroup",
      inputSchema: rgBase.strict(),
      run: (c, input) => c.vpnGatewaysListByResourceGroup(input),
    }),
    defineTool(client, {
      name: "vpn_gateways_delete",
      description: "Deletes a virtual wan vpn gateway.",
      operationId: "VpnGateways_Delete",
      inputSchema: rgBase.extend({ gatewayName: z.string().min(1) }).strict(),
      run: (c, input) => c.vpnGatewaysDelete(input),
    }),
    defineTool(client, {
      name: "vpn_gateways_get",
      description: "Retrieves the details of a virtual wan vpn gateway.",
      operationId: "VpnGateways_Get",
      inputSchema: rgBase.extend({ gatewayName: z.string().min(1) }).strict(),
      run: (c, input) => c.vpnGatewaysGet(input),
    }),
    defineTool(client, {
      name: "vpn_gateways_update_tags",
      description: "Updates virtual wan vpn gateway tags.",
      operationId: "VpnGateways_UpdateTags",
      inputSchema: rgBase
        .extend({ gatewayName: z.string().min(1), body: tagsObjectSchema })
        .strict(),
      run: (c, input) => c.vpnGatewaysUpdateTags(input, input.body),
    }),
    defineTool(client, {
      name: "vpn_gateways_create_or_update",
      description: "Creates a virtual wan vpn gateway if it does not exist else updates it.",
      operationId: "VpnGateways_CreateOrUpdate",
      inputSchema: rgBase
        .extend({ gatewayName: z.string().min(1), body: resourceSchema })
        .strict(),
      run: (c, input) => c.vpnGatewaysCreateOrUpdate(input, input.body),
    }),
    defineTool(client, {
      name: "vpn_connections_list_by_vpn_gateway",
      description: "Retrieves all vpn connections for a particular virtual wan vpn gateway.",
      operationId: "VpnConnections_ListByVpnGateway",
      inputSchema: rgBase.extend({ gatewayName: z.string().min(1) }).strict(),
      run: (c, input) => c.vpnConnectionsListByVpnGateway(input),
    }),
    defineTool(client, {
      name: "vpn_connections_delete",
      description: "Deletes a vpn connection.",
      operationId: "VpnConnections_Delete",
      inputSchema: rgBase
        .extend({ gatewayName: z.string().min(1), connectionName: z.string().min(1) })
        .strict(),
      run: (c, input) => c.vpnConnectionsDelete(input),
    }),
    defineTool(client, {
      name: "vpn_connections_get",
      description: "Retrieves the details of a vpn connection.",
      operationId: "VpnConnections_Get",
      inputSchema: rgBase
        .extend({ gatewayName: z.string().min(1), connectionName: z.string().min(1) })
        .strict(),
      run: (c, input) => c.vpnConnectionsGet(input),
    }),
    defineTool(client, {
      name: "vpn_connections_create_or_update",
      description:
        "Creates a vpn connection to a scalable vpn gateway if it does not exist else updates it.",
      operationId: "VpnConnections_CreateOrUpdate",
      inputSchema: rgBase
        .extend({
          gatewayName: z.string().min(1),
          connectionName: z.string().min(1),
          body: resourceSchema,
        })
        .strict(),
      run: (c, input) => c.vpnConnectionsCreateOrUpdate(input, input.body),
    }),
    defineTool(client, {
      name: "vpn_sites_list_by_resource_group",
      description: "Lists all the vpnSites in a resource group.",
      operationId: "VpnSites_ListByResourceGroup",
      inputSchema: rgBase.strict(),
      run: (c, input) => c.vpnSitesListByResourceGroup(input),
    }),
    defineTool(client, {
      name: "vpn_sites_delete",
      description: "Deletes a VpnSite.",
      operationId: "VpnSites_Delete",
      inputSchema: rgBase.extend({ vpnSiteName: z.string().min(1) }).strict(),
      run: (c, input) => c.vpnSitesDelete(input),
    }),
    defineTool(client, {
      name: "vpn_sites_get",
      description: "Retrieves the details of a VPN site.",
      operationId: "VpnSites_Get",
      inputSchema: rgBase.extend({ vpnSiteName: z.string().min(1) }).strict(),
      run: (c, input) => c.vpnSitesGet(input),
    }),
    defineTool(client, {
      name: "vpn_sites_update_tags",
      description: "Updates VpnSite tags.",
      operationId: "VpnSites_UpdateTags",
      inputSchema: rgBase
        .extend({ vpnSiteName: z.string().min(1), body: tagsObjectSchema })
        .strict(),
      run: (c, input) => c.vpnSitesUpdateTags(input, input.body),
    }),
    defineTool(client, {
      name: "vpn_sites_create_or_update",
      description: "Creates a VpnSite resource if it does not exist else updates it.",
      operationId: "VpnSites_CreateOrUpdate",
      inputSchema: rgBase
        .extend({ vpnSiteName: z.string().min(1), body: resourceSchema })
        .strict(),
      run: (c, input) => c.vpnSitesCreateOrUpdate(input, input.body),
    }),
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
