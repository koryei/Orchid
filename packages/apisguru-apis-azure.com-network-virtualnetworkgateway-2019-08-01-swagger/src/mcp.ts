import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AzureResource,
  type BgpPeerStatusListResult,
  type ClientOptions,
  type ConnectionResetSharedKey,
  type ConnectionSharedKey,
  type GatewayRouteListResult,
  type ListResult,
  type VpnClientConnectionHealthDetailListResult,
  type VpnClientIPsecParameters,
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

/** Semantic MCP server exposing every operation of the Azure Network API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2019-08-01-swagger";
const SERVER_VERSION = "2019-08-01";

const CONNECTIONS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections";
const CONNECTION = `${CONNECTIONS}/{virtualNetworkGatewayConnectionName}`;
const LOCAL_GATEWAYS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways";
const LOCAL_GATEWAY = `${LOCAL_GATEWAYS}/{localNetworkGatewayName}`;
const GATEWAYS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways";
const GATEWAY = `${GATEWAYS}/{virtualNetworkGatewayName}`;

const subscriptionId = z.string().min(1).describe("Azure subscription id");
const resourceGroupName = z.string().min(1).describe("Azure resource group name");
const apiVersion = z.string().min(1).optional().describe("Azure api-version override (default 2019-08-01)");
const connectionName = z.string().min(1).describe("Virtual network gateway connection name");
const localGatewayName = z.string().min(1).describe("Local network gateway name");
const gatewayName = z.string().min(1).describe("Virtual network gateway name");

const scopeSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();
const connectionScopeSchema = z
  .object({ subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName: connectionName, apiVersion })
  .strict();
const localGatewayScopeSchema = z
  .object({ subscriptionId, resourceGroupName, localNetworkGatewayName: localGatewayName, apiVersion })
  .strict();
const gatewayScopeSchema = z
  .object({ subscriptionId, resourceGroupName, virtualNetworkGatewayName: gatewayName, apiVersion })
  .strict();

const tagsBody = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags to merge") })
  .strict()
  .describe("Tags object for patch operations");

const resourceBody = z.record(z.unknown()).describe("Azure resource payload (id, location, tags, properties)");

const sharedKeyBody = z
  .object({
    id: z.string().optional().describe("Resource id"),
    value: z.string().min(1).describe("The shared key value"),
  })
  .strict();

const resetSharedKeyBody = z
  .object({ keyLength: z.number().int().min(1).max(128).describe("New shared key length, 1..128") })
  .strict();

const packetCaptureStartBody = z
  .object({ filterData: z.string().optional().describe("Optional packet capture filter") })
  .strict()
  .optional();

const packetCaptureStopBody = z
  .object({ sasUrl: z.string().optional().describe("SAS url of the capture storage") })
  .strict();

const vpnDeviceScriptBody = z
  .object({
    deviceFamily: z.string().optional().describe("VPN device family"),
    firmwareVersion: z.string().optional().describe("VPN device firmware version"),
    vendor: z.string().optional().describe("VPN device vendor"),
  })
  .strict();

const vpnClientParametersBody = z
  .object({
    authenticationMethod: z.enum(["EAPTLS", "EAPMSCHAPv2"]).optional(),
    clientRootCertificates: z.array(z.string()).optional(),
    processorArchitecture: z.enum(["Amd64", "X86"]).optional(),
    radiusServerAuthCertificate: z.string().optional(),
  })
  .strict();

const ipsecParametersBody = z
  .object({
    saLifeTimeSeconds: z.number().int().nonnegative(),
    saDataSizeKilobytes: z.number().int().nonnegative(),
    ipsecEncryption: z.string().min(1),
    ipsecIntegrity: z.string().min(1),
    ikeEncryption: z.string().min(1),
    ikeIntegrity: z.string().min(1),
    dhGroup: z.string().min(1),
    pfsGroup: z.string().min(1),
  })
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

interface ToolConfig<Schema extends z.ZodTypeAny, Out> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  execute: (parsed: z.infer<Schema>, client: OrchidClient) => Promise<Out>;
}

function defineTool<Schema extends z.ZodTypeAny, Out>(
  client: OrchidClient,
  config: ToolConfig<Schema, Out>
): McpTool<Schema> {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: (input) => run(config.inputSchema, input, (parsed) => config.execute(parsed, client)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client (100% of OpenAPI operations). */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool(client, {
      name: "virtual_network_gateway_connections_list",
      description: "Retrieve all virtual network gateway connections in a resource group.",
      method: "GET",
      path: CONNECTIONS,
      operationId: "VirtualNetworkGatewayConnections_List",
      inputSchema: scopeSchema,
      execute: (p): Promise<ListResult<AzureResource>> =>
        client.listVirtualNetworkGatewayConnections(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName },
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateway_connections_delete",
      description: "Delete the specified virtual network gateway connection.",
      method: "DELETE",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_Delete",
      inputSchema: connectionScopeSchema,
      execute: (p): Promise<void> =>
        client.deleteVirtualNetworkGatewayConnection(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName,
          },
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateway_connections_get",
      description: "Get the specified virtual network gateway connection by resource group.",
      method: "GET",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_Get",
      inputSchema: connectionScopeSchema,
      execute: (p): Promise<AzureResource> =>
        client.getVirtualNetworkGatewayConnection(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName,
          },
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateway_connections_update_tags",
      description: "Update tags of a virtual network gateway connection.",
      method: "PATCH",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_UpdateTags",
      inputSchema: connectionScopeSchema.extend({ body: tagsBody }),
      execute: (p): Promise<AzureResource> =>
        client.updateVirtualNetworkGatewayConnectionTags(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName,
          },
          p.body,
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateway_connections_create_or_update",
      description: "Create or update a virtual network gateway connection in the specified resource group.",
      method: "PUT",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate",
      inputSchema: connectionScopeSchema.extend({ body: resourceBody }),
      execute: (p): Promise<AzureResource> =>
        client.createOrUpdateVirtualNetworkGatewayConnection(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName,
          },
          p.body,
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateway_connections_get_shared_key",
      description: "Retrieve the shared key of a virtual network gateway connection.",
      method: "GET",
      path: `${CONNECTION}/sharedkey`,
      operationId: "VirtualNetworkGatewayConnections_GetSharedKey",
      inputSchema: connectionScopeSchema,
      execute: (p): Promise<ConnectionSharedKey> =>
        client.getVirtualNetworkGatewayConnectionSharedKey(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName,
          },
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateway_connections_set_shared_key",
      description: "Set the shared key of a virtual network gateway connection.",
      method: "PUT",
      path: `${CONNECTION}/sharedkey`,
      operationId: "VirtualNetworkGatewayConnections_SetSharedKey",
      inputSchema: connectionScopeSchema.extend({ body: sharedKeyBody }),
      execute: (p): Promise<ConnectionSharedKey> =>
        client.setVirtualNetworkGatewayConnectionSharedKey(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName,
          },
          p.body,
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateway_connections_reset_shared_key",
      description: "Reset the shared key of a virtual network gateway connection.",
      method: "POST",
      path: `${CONNECTION}/sharedkey/reset`,
      operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
      inputSchema: connectionScopeSchema.extend({ body: resetSharedKeyBody }),
      execute: (p): Promise<ConnectionResetSharedKey> =>
        client.resetVirtualNetworkGatewayConnectionSharedKey(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName,
          },
          p.body,
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateway_connections_start_packet_capture",
      description: "Start packet capture on a virtual network gateway connection.",
      method: "POST",
      path: `${CONNECTION}/startPacketCapture`,
      operationId: "VirtualNetworkGatewayConnections_StartPacketCapture",
      inputSchema: connectionScopeSchema.extend({ body: packetCaptureStartBody }),
      execute: (p): Promise<string> =>
        client.startVirtualNetworkGatewayConnectionPacketCapture(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName,
          },
          p.body ?? {},
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateway_connections_stop_packet_capture",
      description: "Stop packet capture on a virtual network gateway connection.",
      method: "POST",
      path: `${CONNECTION}/stopPacketCapture`,
      operationId: "VirtualNetworkGatewayConnections_StopPacketCapture",
      inputSchema: connectionScopeSchema.extend({ body: packetCaptureStopBody }),
      execute: (p): Promise<string> =>
        client.stopVirtualNetworkGatewayConnectionPacketCapture(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName,
          },
          p.body,
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateways_vpn_device_configuration_script",
      description: "Get the XML representation of a VPN device configuration script.",
      method: "POST",
      path: `${CONNECTION}/vpndeviceconfigurationscript`,
      operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript",
      inputSchema: connectionScopeSchema.extend({ body: vpnDeviceScriptBody }),
      execute: (p): Promise<string> =>
        client.vpnDeviceConfigurationScript(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName,
          },
          p.body,
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "local_network_gateways_list",
      description: "Get all local network gateways in a resource group.",
      method: "GET",
      path: LOCAL_GATEWAYS,
      operationId: "LocalNetworkGateways_List",
      inputSchema: scopeSchema,
      execute: (p): Promise<ListResult<AzureResource>> =>
        client.listLocalNetworkGateways(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName },
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "local_network_gateways_delete",
      description: "Delete the specified local network gateway.",
      method: "DELETE",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_Delete",
      inputSchema: localGatewayScopeSchema,
      execute: (p): Promise<void> =>
        client.deleteLocalNetworkGateway(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            localNetworkGatewayName: p.localNetworkGatewayName,
          },
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "local_network_gateways_get",
      description: "Get the specified local network gateway in a resource group.",
      method: "GET",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_Get",
      inputSchema: localGatewayScopeSchema,
      execute: (p): Promise<AzureResource> =>
        client.getLocalNetworkGateway(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            localNetworkGatewayName: p.localNetworkGatewayName,
          },
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "local_network_gateways_update_tags",
      description: "Update tags of a local network gateway.",
      method: "PATCH",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_UpdateTags",
      inputSchema: localGatewayScopeSchema.extend({ body: tagsBody }),
      execute: (p): Promise<AzureResource> =>
        client.updateLocalNetworkGatewayTags(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            localNetworkGatewayName: p.localNetworkGatewayName,
          },
          p.body,
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "local_network_gateways_create_or_update",
      description: "Create or update a local network gateway in the specified resource group.",
      method: "PUT",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_CreateOrUpdate",
      inputSchema: localGatewayScopeSchema.extend({ body: resourceBody }),
      execute: (p): Promise<AzureResource> =>
        client.createOrUpdateLocalNetworkGateway(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            localNetworkGatewayName: p.localNetworkGatewayName,
          },
          p.body,
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateways_list",
      description: "Get all virtual network gateways in a resource group.",
      method: "GET",
      path: GATEWAYS,
      operationId: "VirtualNetworkGateways_List",
      inputSchema: scopeSchema,
      execute: (p): Promise<ListResult<AzureResource>> =>
        client.listVirtualNetworkGateways(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName },
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateways_delete",
      description: "Delete the specified virtual network gateway.",
      method: "DELETE",
      path: GATEWAY,
      operationId: "VirtualNetworkGateways_Delete",
      inputSchema: gatewayScopeSchema,
      execute: (p): Promise<void> =>
        client.deleteVirtualNetworkGateway(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          },
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateways_get",
      description: "Get the specified virtual network gateway by resource group.",
      method: "GET",
      path: GATEWAY,
      operationId: "VirtualNetworkGateways_Get",
      inputSchema: gatewayScopeSchema,
      execute: (p): Promise<AzureResource> =>
        client.getVirtualNetworkGateway(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          },
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateways_update_tags",
      description: "Update tags of a virtual network gateway.",
      method: "PATCH",
      path: GATEWAY,
      operationId: "VirtualNetworkGateways_UpdateTags",
      inputSchema: gatewayScopeSchema.extend({ body: tagsBody }),
      execute: (p): Promise<AzureResource> =>
        client.updateVirtualNetworkGatewayTags(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          },
          p.body,
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateways_create_or_update",
      description: "Create or update a virtual network gateway in the specified resource group.",
      method: "PUT",
      path: GATEWAY,
      operationId: "VirtualNetworkGateways_CreateOrUpdate",
      inputSchema: gatewayScopeSchema.extend({ body: resourceBody }),
      execute: (p): Promise<AzureResource> =>
        client.createOrUpdateVirtualNetworkGateway(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          },
          p.body,
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateways_list_connections",
      description: "Get all the connections in a virtual network gateway.",
      method: "GET",
      path: `${GATEWAY}/connections`,
      operationId: "VirtualNetworkGateways_ListConnections",
      inputSchema: gatewayScopeSchema,
      execute: (p): Promise<ListResult<AzureResource>> =>
        client.listConnectionsOfVirtualNetworkGateway(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          },
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateways_generatevpnclientpackage",
      description: "Generate a VPN client package for the P2S client of the virtual network gateway.",
      method: "POST",
      path: `${GATEWAY}/generatevpnclientpackage`,
      operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
      inputSchema: gatewayScopeSchema.extend({ body: vpnClientParametersBody }),
      execute: (p): Promise<string> =>
        client.generateVpnClientPackage(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          },
          p.body,
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateways_generate_vpn_profile",
      description: "Generate a VPN profile for the P2S client of the virtual network gateway.",
      method: "POST",
      path: `${GATEWAY}/generatevpnprofile`,
      operationId: "VirtualNetworkGateways_GenerateVpnProfile",
      inputSchema: gatewayScopeSchema.extend({ body: vpnClientParametersBody }),
      execute: (p): Promise<string> =>
        client.generateVpnProfile(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          },
          p.body,
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateways_get_advertised_routes",
      description: "List the routes the virtual network gateway advertises to the specified peer.",
      method: "POST",
      path: `${GATEWAY}/getAdvertisedRoutes`,
      operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
      inputSchema: gatewayScopeSchema.extend({ peer: z.string().min(1).describe("IP address of the peer") }),
      execute: (p): Promise<GatewayRouteListResult> =>
        client.getAdvertisedRoutes(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          },
          p.peer,
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateways_get_bgp_peer_status",
      description: "Retrieve the status of all BGP peers of the virtual network gateway.",
      method: "POST",
      path: `${GATEWAY}/getBgpPeerStatus`,
      operationId: "VirtualNetworkGateways_GetBgpPeerStatus",
      inputSchema: gatewayScopeSchema.extend({
        peer: z.string().min(1).optional().describe("IP address of the peer to query"),
      }),
      execute: (p): Promise<BgpPeerStatusListResult> =>
        client.getBgpPeerStatus(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          },
          { apiVersion: p.apiVersion, query: { peer: p.peer } }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateways_get_learned_routes",
      description: "List the routes the virtual network gateway has learned, including BGP peers.",
      method: "POST",
      path: `${GATEWAY}/getLearnedRoutes`,
      operationId: "VirtualNetworkGateways_GetLearnedRoutes",
      inputSchema: gatewayScopeSchema,
      execute: (p): Promise<GatewayRouteListResult> =>
        client.getLearnedRoutes(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          },
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateways_get_vpnclient_connection_health",
      description: "Get VPN client connection health detail per P2S client connection.",
      method: "POST",
      path: `${GATEWAY}/getVpnClientConnectionHealth`,
      operationId: "VirtualNetworkGateways_GetVpnclientConnectionHealth",
      inputSchema: gatewayScopeSchema,
      execute: (p): Promise<VpnClientConnectionHealthDetailListResult> =>
        client.getVpnClientConnectionHealth(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          },
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateways_get_vpnclient_ipsec_parameters",
      description: "Retrieve the vpnclient ipsec policy for the P2S client of the virtual network gateway.",
      method: "POST",
      path: `${GATEWAY}/getvpnclientipsecparameters`,
      operationId: "VirtualNetworkGateways_GetVpnclientIpsecParameters",
      inputSchema: gatewayScopeSchema,
      execute: (p): Promise<VpnClientIPsecParameters> =>
        client.getVpnClientIpsecParameters(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          },
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateways_get_vpn_profile_package_url",
      description: "Get the pre-generated VPN profile package URL for the P2S client.",
      method: "POST",
      path: `${GATEWAY}/getvpnprofilepackageurl`,
      operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl",
      inputSchema: gatewayScopeSchema,
      execute: (p): Promise<string> =>
        client.getVpnProfilePackageUrl(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          },
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateways_reset",
      description: "Reset the primary of the virtual network gateway.",
      method: "POST",
      path: `${GATEWAY}/reset`,
      operationId: "VirtualNetworkGateways_Reset",
      inputSchema: gatewayScopeSchema.extend({
        gatewayVip: z
          .string()
          .min(1)
          .optional()
          .describe("VIP address for active-active enabled gateways"),
      }),
      execute: (p): Promise<AzureResource> =>
        client.resetVirtualNetworkGateway(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          },
          { apiVersion: p.apiVersion, query: { gatewayVip: p.gatewayVip } }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateways_reset_vpn_client_shared_key",
      description: "Reset the VPN client shared key of the virtual network gateway.",
      method: "POST",
      path: `${GATEWAY}/resetvpnclientsharedkey`,
      operationId: "VirtualNetworkGateways_ResetVpnClientSharedKey",
      inputSchema: gatewayScopeSchema,
      execute: (p): Promise<void> =>
        client.resetVpnClientSharedKey(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          },
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateways_set_vpnclient_ipsec_parameters",
      description: "Set the vpnclient ipsec policy for the P2S client of the virtual network gateway.",
      method: "POST",
      path: `${GATEWAY}/setvpnclientipsecparameters`,
      operationId: "VirtualNetworkGateways_SetVpnclientIpsecParameters",
      inputSchema: gatewayScopeSchema.extend({ body: ipsecParametersBody }),
      execute: (p): Promise<VpnClientIPsecParameters> =>
        client.setVpnClientIpsecParameters(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          },
          p.body,
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateways_start_packet_capture",
      description: "Start packet capture on the virtual network gateway.",
      method: "POST",
      path: `${GATEWAY}/startPacketCapture`,
      operationId: "VirtualNetworkGateways_StartPacketCapture",
      inputSchema: gatewayScopeSchema.extend({ body: packetCaptureStartBody }),
      execute: (p): Promise<string> =>
        client.startVirtualNetworkGatewayPacketCapture(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          },
          p.body ?? {},
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateways_stop_packet_capture",
      description: "Stop packet capture on the virtual network gateway.",
      method: "POST",
      path: `${GATEWAY}/stopPacketCapture`,
      operationId: "VirtualNetworkGateways_StopPacketCapture",
      inputSchema: gatewayScopeSchema.extend({ body: packetCaptureStopBody }),
      execute: (p): Promise<string> =>
        client.stopVirtualNetworkGatewayPacketCapture(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          },
          p.body,
          { apiVersion: p.apiVersion }
        ),
    }),
    defineTool(client, {
      name: "virtual_network_gateways_supported_vpn_devices",
      description: "Get the XML representation of the supported VPN devices.",
      method: "POST",
      path: `${GATEWAY}/supportedvpndevices`,
      operationId: "VirtualNetworkGateways_SupportedVpnDevices",
      inputSchema: gatewayScopeSchema,
      execute: (p): Promise<string> =>
        client.supportedVpnDevices(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          },
          { apiVersion: p.apiVersion }
        ),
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
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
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
