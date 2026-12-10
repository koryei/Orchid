import { z } from "zod";
import {
  ApiError,
  AzureClient,
  type BgpPeerStatusListResult,
  type ClientOptions,
  type ConnectionResetSharedKey,
  type ConnectionSharedKey,
  type GatewayRouteListResult,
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

/** Semantic MCP server exposing every operation of the Virtual Network Gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2019-06-01-swagger";
const SERVER_VERSION = "2019-06-01";

const CONNECTIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections";
const CONNECTION_PATH = `${CONNECTIONS_PATH}/{virtualNetworkGatewayConnectionName}`;
const SHARED_KEY_PATH = `${CONNECTION_PATH}/sharedkey`;
const SHARED_KEY_RESET_PATH = `${SHARED_KEY_PATH}/reset`;
const VPN_DEVICE_SCRIPT_PATH = `${CONNECTION_PATH}/vpndeviceconfigurationscript`;
const LOCAL_GATEWAYS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways";
const LOCAL_GATEWAY_PATH = `${LOCAL_GATEWAYS_PATH}/{localNetworkGatewayName}`;
const GATEWAYS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways";
const GATEWAY_PATH = `${GATEWAYS_PATH}/{virtualNetworkGatewayName}`;
const GATEWAY_CONNECTIONS_PATH = `${GATEWAY_PATH}/connections`;
const GATEWAY_GENERATE_CLIENT_PACKAGE_PATH = `${GATEWAY_PATH}/generatevpnclientpackage`;
const GATEWAY_GENERATE_PROFILE_PATH = `${GATEWAY_PATH}/generatevpnprofile`;
const GATEWAY_ADVERTISED_ROUTES_PATH = `${GATEWAY_PATH}/getAdvertisedRoutes`;
const GATEWAY_BGP_PEER_STATUS_PATH = `${GATEWAY_PATH}/getBgpPeerStatus`;
const GATEWAY_LEARNED_ROUTES_PATH = `${GATEWAY_PATH}/getLearnedRoutes`;
const GATEWAY_VPN_CLIENT_HEALTH_PATH = `${GATEWAY_PATH}/getVpnClientConnectionHealth`;
const GATEWAY_IPSEC_PARAMS_PATH = `${GATEWAY_PATH}/getvpnclientipsecparameters`;
const GATEWAY_PROFILE_PACKAGE_URL_PATH = `${GATEWAY_PATH}/getvpnprofilepackageurl`;
const GATEWAY_RESET_PATH = `${GATEWAY_PATH}/reset`;
const GATEWAY_RESET_VPN_CLIENT_KEY_PATH = `${GATEWAY_PATH}/resetvpnclientsharedkey`;
const GATEWAY_SET_IPSEC_PARAMS_PATH = `${GATEWAY_PATH}/setvpnclientipsecparameters`;
const GATEWAY_SUPPORTED_DEVICES_PATH = `${GATEWAY_PATH}/supportedvpndevices`;

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; falls back to the client default");
const resourceGroupName = z.string().min(1).describe("Resource group that holds the resource");
const connectionName = z.string().min(1).describe("Virtual network gateway connection name");
const localGatewayName = z.string().min(1).describe("Local network gateway name");
const gatewayName = z.string().min(1).describe("Virtual network gateway name");

const groupSchema = z.object({ subscriptionId, resourceGroupName }).strict();
const connectionSchema = z
  .object({ subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName: connectionName })
  .strict();
const localGatewaySchema = z
  .object({ subscriptionId, resourceGroupName, localNetworkGatewayName: localGatewayName })
  .strict();
const gatewaySchema = z
  .object({ subscriptionId, resourceGroupName, virtualNetworkGatewayName: gatewayName })
  .strict();

const tagsSchema = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags to merge") })
  .strict();
const resourceBodySchema = z
  .record(z.unknown())
  .describe("Azure resource payload (for example the VirtualNetworkGateway or connection body)");
const sharedKeySchema = z
  .object({ id: z.string().optional(), value: z.string().min(1).describe("Shared key value") })
  .strict();
const resetSharedKeySchema = z
  .object({ keyLength: z.number().int().min(1).max(128).describe("New key length, between 1 and 128") })
  .strict();
const vpnDeviceScriptSchema = z
  .object({
    vendor: z.string().optional().describe("VPN device vendor"),
    deviceFamily: z.string().optional().describe("VPN device family"),
    firmwareVersion: z.string().optional().describe("VPN device firmware version"),
  })
  .strict();
const vpnClientParametersSchema = z
  .object({
    processorArchitecture: z.enum(["Amd64", "X86"]).optional(),
    authenticationMethod: z.enum(["EAPTLS", "EAPMSCHAPv2"]).optional(),
    radiusServerAuthCertificate: z.string().optional(),
    clientRootCertificates: z.array(z.string()).optional(),
  })
  .strict();
const ipsecParametersSchema = z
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
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  execute: (input: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(definition: ToolDefinition<Schema>): McpTool<Schema> {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: (input) => run(definition.inputSchema, input, definition.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AzureClient): readonly McpTool[] {
  return [
    defineTool({
      name: "connections_list",
      description: "List every virtual network gateway connection in a resource group (VirtualNetworkGatewayConnections_List).",
      method: "GET",
      path: CONNECTIONS_PATH,
      operationId: "VirtualNetworkGatewayConnections_List",
      inputSchema: groupSchema,
      execute: (input) => client.listVirtualNetworkGatewayConnections(input),
    }),
    defineTool({
      name: "connection_delete",
      description: "Delete one virtual network gateway connection (VirtualNetworkGatewayConnections_Delete).",
      method: "DELETE",
      path: CONNECTION_PATH,
      operationId: "VirtualNetworkGatewayConnections_Delete",
      inputSchema: connectionSchema,
      execute: (input) => client.deleteVirtualNetworkGatewayConnection(input),
    }),
    defineTool({
      name: "connection_get",
      description: "Get one virtual network gateway connection by name (VirtualNetworkGatewayConnections_Get).",
      method: "GET",
      path: CONNECTION_PATH,
      operationId: "VirtualNetworkGatewayConnections_Get",
      inputSchema: connectionSchema,
      execute: (input) => client.getVirtualNetworkGatewayConnection(input),
    }),
    defineTool({
      name: "connection_update_tags",
      description: "Update tags on a virtual network gateway connection (VirtualNetworkGatewayConnections_UpdateTags).",
      method: "PATCH",
      path: CONNECTION_PATH,
      operationId: "VirtualNetworkGatewayConnections_UpdateTags",
      inputSchema: connectionSchema.merge(tagsSchema),
      execute: (input) =>
        client.updateVirtualNetworkGatewayConnectionTags(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            virtualNetworkGatewayConnectionName: input.virtualNetworkGatewayConnectionName,
          },
          { tags: input.tags }
        ),
    }),
    defineTool({
      name: "connection_create_or_update",
      description: "Create or update a virtual network gateway connection (VirtualNetworkGatewayConnections_CreateOrUpdate).",
      method: "PUT",
      path: CONNECTION_PATH,
      operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkGatewayConnectionName: connectionName,
          body: resourceBodySchema,
        })
        .strict(),
      execute: (input) =>
        client.createOrUpdateVirtualNetworkGatewayConnection(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            virtualNetworkGatewayConnectionName: input.virtualNetworkGatewayConnectionName,
          },
          input.body
        ),
    }),
    defineTool({
      name: "connection_get_shared_key",
      description: "Read the shared key of a connection (VirtualNetworkGatewayConnections_GetSharedKey).",
      method: "GET",
      path: SHARED_KEY_PATH,
      operationId: "VirtualNetworkGatewayConnections_GetSharedKey",
      inputSchema: connectionSchema,
      execute: (input): Promise<ConnectionSharedKey> => client.getVirtualNetworkGatewayConnectionSharedKey(input),
    }),
    defineTool({
      name: "connection_set_shared_key",
      description: "Set the shared key of a connection (VirtualNetworkGatewayConnections_SetSharedKey).",
      method: "PUT",
      path: SHARED_KEY_PATH,
      operationId: "VirtualNetworkGatewayConnections_SetSharedKey",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkGatewayConnectionName: connectionName,
          body: sharedKeySchema,
        })
        .strict(),
      execute: (input): Promise<ConnectionSharedKey> =>
        client.setVirtualNetworkGatewayConnectionSharedKey(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            virtualNetworkGatewayConnectionName: input.virtualNetworkGatewayConnectionName,
          },
          input.body
        ),
    }),
    defineTool({
      name: "connection_reset_shared_key",
      description: "Reset the shared key of a connection (VirtualNetworkGatewayConnections_ResetSharedKey).",
      method: "POST",
      path: SHARED_KEY_RESET_PATH,
      operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkGatewayConnectionName: connectionName,
          body: resetSharedKeySchema,
        })
        .strict(),
      execute: (input): Promise<ConnectionResetSharedKey> =>
        client.resetVirtualNetworkGatewayConnectionSharedKey(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            virtualNetworkGatewayConnectionName: input.virtualNetworkGatewayConnectionName,
          },
          input.body
        ),
    }),
    defineTool({
      name: "vpn_device_configuration_script",
      description: "Get the XML VPN device configuration script (VirtualNetworkGateways_VpnDeviceConfigurationScript).",
      method: "POST",
      path: VPN_DEVICE_SCRIPT_PATH,
      operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkGatewayConnectionName: connectionName,
          body: vpnDeviceScriptSchema,
        })
        .strict(),
      execute: (input): Promise<string> =>
        client.vpnDeviceConfigurationScript(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            virtualNetworkGatewayConnectionName: input.virtualNetworkGatewayConnectionName,
          },
          input.body
        ),
    }),
    defineTool({
      name: "local_network_gateways_list",
      description: "List local network gateways in a resource group (LocalNetworkGateways_List).",
      method: "GET",
      path: LOCAL_GATEWAYS_PATH,
      operationId: "LocalNetworkGateways_List",
      inputSchema: groupSchema,
      execute: (input) => client.listLocalNetworkGateways(input),
    }),
    defineTool({
      name: "local_network_gateway_delete",
      description: "Delete a local network gateway (LocalNetworkGateways_Delete).",
      method: "DELETE",
      path: LOCAL_GATEWAY_PATH,
      operationId: "LocalNetworkGateways_Delete",
      inputSchema: localGatewaySchema,
      execute: (input) => client.deleteLocalNetworkGateway(input),
    }),
    defineTool({
      name: "local_network_gateway_get",
      description: "Get a local network gateway (LocalNetworkGateways_Get).",
      method: "GET",
      path: LOCAL_GATEWAY_PATH,
      operationId: "LocalNetworkGateways_Get",
      inputSchema: localGatewaySchema,
      execute: (input) => client.getLocalNetworkGateway(input),
    }),
    defineTool({
      name: "local_network_gateway_update_tags",
      description: "Update tags on a local network gateway (LocalNetworkGateways_UpdateTags).",
      method: "PATCH",
      path: LOCAL_GATEWAY_PATH,
      operationId: "LocalNetworkGateways_UpdateTags",
      inputSchema: localGatewaySchema.merge(tagsSchema),
      execute: (input) =>
        client.updateLocalNetworkGatewayTags(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            localNetworkGatewayName: input.localNetworkGatewayName,
          },
          { tags: input.tags }
        ),
    }),
    defineTool({
      name: "local_network_gateway_create_or_update",
      description: "Create or update a local network gateway (LocalNetworkGateways_CreateOrUpdate).",
      method: "PUT",
      path: LOCAL_GATEWAY_PATH,
      operationId: "LocalNetworkGateways_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          localNetworkGatewayName: localGatewayName,
          body: resourceBodySchema,
        })
        .strict(),
      execute: (input) =>
        client.createOrUpdateLocalNetworkGateway(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            localNetworkGatewayName: input.localNetworkGatewayName,
          },
          input.body
        ),
    }),
    defineTool({
      name: "virtual_network_gateways_list",
      description: "List virtual network gateways in a resource group (VirtualNetworkGateways_List).",
      method: "GET",
      path: GATEWAYS_PATH,
      operationId: "VirtualNetworkGateways_List",
      inputSchema: groupSchema,
      execute: (input) => client.listVirtualNetworkGateways(input),
    }),
    defineTool({
      name: "virtual_network_gateway_delete",
      description: "Delete a virtual network gateway (VirtualNetworkGateways_Delete).",
      method: "DELETE",
      path: GATEWAY_PATH,
      operationId: "VirtualNetworkGateways_Delete",
      inputSchema: gatewaySchema,
      execute: (input) => client.deleteVirtualNetworkGateway(input),
    }),
    defineTool({
      name: "virtual_network_gateway_get",
      description: "Get a virtual network gateway (VirtualNetworkGateways_Get).",
      method: "GET",
      path: GATEWAY_PATH,
      operationId: "VirtualNetworkGateways_Get",
      inputSchema: gatewaySchema,
      execute: (input) => client.getVirtualNetworkGateway(input),
    }),
    defineTool({
      name: "virtual_network_gateway_update_tags",
      description: "Update tags on a virtual network gateway (VirtualNetworkGateways_UpdateTags).",
      method: "PATCH",
      path: GATEWAY_PATH,
      operationId: "VirtualNetworkGateways_UpdateTags",
      inputSchema: gatewaySchema.merge(tagsSchema),
      execute: (input) =>
        client.updateVirtualNetworkGatewayTags(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            virtualNetworkGatewayName: input.virtualNetworkGatewayName,
          },
          { tags: input.tags }
        ),
    }),
    defineTool({
      name: "virtual_network_gateway_create_or_update",
      description: "Create or update a virtual network gateway (VirtualNetworkGateways_CreateOrUpdate).",
      method: "PUT",
      path: GATEWAY_PATH,
      operationId: "VirtualNetworkGateways_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkGatewayName: gatewayName,
          body: resourceBodySchema,
        })
        .strict(),
      execute: (input) =>
        client.createOrUpdateVirtualNetworkGateway(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            virtualNetworkGatewayName: input.virtualNetworkGatewayName,
          },
          input.body
        ),
    }),
    defineTool({
      name: "virtual_network_gateway_list_connections",
      description: "List connections of a virtual network gateway (VirtualNetworkGateways_ListConnections).",
      method: "GET",
      path: GATEWAY_CONNECTIONS_PATH,
      operationId: "VirtualNetworkGateways_ListConnections",
      inputSchema: gatewaySchema,
      execute: (input) => client.listGatewayConnections(input),
    }),
    defineTool({
      name: "virtual_network_gateway_generate_vpn_client_package",
      description: "Generate a P2S VPN client package (VirtualNetworkGateways_Generatevpnclientpackage).",
      method: "POST",
      path: GATEWAY_GENERATE_CLIENT_PACKAGE_PATH,
      operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkGatewayName: gatewayName,
          body: vpnClientParametersSchema,
        })
        .strict(),
      execute: (input): Promise<string> =>
        client.generateVpnClientPackage(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            virtualNetworkGatewayName: input.virtualNetworkGatewayName,
          },
          input.body
        ),
    }),
    defineTool({
      name: "virtual_network_gateway_generate_vpn_profile",
      description: "Generate a P2S VPN profile (VirtualNetworkGateways_GenerateVpnProfile).",
      method: "POST",
      path: GATEWAY_GENERATE_PROFILE_PATH,
      operationId: "VirtualNetworkGateways_GenerateVpnProfile",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkGatewayName: gatewayName,
          body: vpnClientParametersSchema,
        })
        .strict(),
      execute: (input): Promise<string> =>
        client.generateVpnProfile(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            virtualNetworkGatewayName: input.virtualNetworkGatewayName,
          },
          input.body
        ),
    }),
    defineTool({
      name: "virtual_network_gateway_get_advertised_routes",
      description: "List routes advertised to a peer (VirtualNetworkGateways_GetAdvertisedRoutes).",
      method: "POST",
      path: GATEWAY_ADVERTISED_ROUTES_PATH,
      operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkGatewayName: gatewayName,
          peer: z.string().min(1).describe("IP address of the peer"),
        })
        .strict(),
      execute: (input): Promise<GatewayRouteListResult> => client.getAdvertisedRoutes(input),
    }),
    defineTool({
      name: "virtual_network_gateway_get_bgp_peer_status",
      description: "Retrieve the status of all BGP peers (VirtualNetworkGateways_GetBgpPeerStatus).",
      method: "POST",
      path: GATEWAY_BGP_PEER_STATUS_PATH,
      operationId: "VirtualNetworkGateways_GetBgpPeerStatus",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkGatewayName: gatewayName,
          peer: z.string().min(1).optional().describe("IP address of the peer to query"),
        })
        .strict(),
      execute: (input): Promise<BgpPeerStatusListResult> => client.getBgpPeerStatus(input),
    }),
    defineTool({
      name: "virtual_network_gateway_get_learned_routes",
      description: "List routes learned by the gateway (VirtualNetworkGateways_GetLearnedRoutes).",
      method: "POST",
      path: GATEWAY_LEARNED_ROUTES_PATH,
      operationId: "VirtualNetworkGateways_GetLearnedRoutes",
      inputSchema: gatewaySchema,
      execute: (input): Promise<GatewayRouteListResult> => client.getLearnedRoutes(input),
    }),
    defineTool({
      name: "virtual_network_gateway_get_vpn_client_connection_health",
      description: "P2S client connection health details (VirtualNetworkGateways_GetVpnclientConnectionHealth).",
      method: "POST",
      path: GATEWAY_VPN_CLIENT_HEALTH_PATH,
      operationId: "VirtualNetworkGateways_GetVpnclientConnectionHealth",
      inputSchema: gatewaySchema,
      execute: (input): Promise<VpnClientConnectionHealthDetailListResult> =>
        client.getVpnClientConnectionHealth(input),
    }),
    defineTool({
      name: "virtual_network_gateway_get_vpn_client_ipsec_parameters",
      description: "Read the P2S IPSec policy (VirtualNetworkGateways_GetVpnclientIpsecParameters).",
      method: "POST",
      path: GATEWAY_IPSEC_PARAMS_PATH,
      operationId: "VirtualNetworkGateways_GetVpnclientIpsecParameters",
      inputSchema: gatewaySchema,
      execute: (input): Promise<VpnClientIPsecParameters> => client.getVpnClientIpsecParameters(input),
    }),
    defineTool({
      name: "virtual_network_gateway_get_vpn_profile_package_url",
      description: "Get the pre-generated P2S profile package URL (VirtualNetworkGateways_GetVpnProfilePackageUrl).",
      method: "POST",
      path: GATEWAY_PROFILE_PACKAGE_URL_PATH,
      operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl",
      inputSchema: gatewaySchema,
      execute: (input): Promise<string> => client.getVpnProfilePackageUrl(input),
    }),
    defineTool({
      name: "virtual_network_gateway_reset",
      description: "Reset the primary instance of a gateway (VirtualNetworkGateways_Reset).",
      method: "POST",
      path: GATEWAY_RESET_PATH,
      operationId: "VirtualNetworkGateways_Reset",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkGatewayName: gatewayName,
          gatewayVip: z.string().min(1).optional().describe("Gateway VIP for active-active gateways"),
        })
        .strict(),
      execute: (input) => client.resetVirtualNetworkGateway(input),
    }),
    defineTool({
      name: "virtual_network_gateway_reset_vpn_client_shared_key",
      description: "Reset the P2S client shared key (VirtualNetworkGateways_ResetVpnClientSharedKey).",
      method: "POST",
      path: GATEWAY_RESET_VPN_CLIENT_KEY_PATH,
      operationId: "VirtualNetworkGateways_ResetVpnClientSharedKey",
      inputSchema: gatewaySchema,
      execute: (input) => client.resetVpnClientSharedKey(input),
    }),
    defineTool({
      name: "virtual_network_gateway_set_vpn_client_ipsec_parameters",
      description: "Set the P2S IPSec policy (VirtualNetworkGateways_SetVpnclientIpsecParameters).",
      method: "POST",
      path: GATEWAY_SET_IPSEC_PARAMS_PATH,
      operationId: "VirtualNetworkGateways_SetVpnclientIpsecParameters",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkGatewayName: gatewayName,
          body: ipsecParametersSchema,
        })
        .strict(),
      execute: (input): Promise<VpnClientIPsecParameters> =>
        client.setVpnClientIpsecParameters(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            virtualNetworkGatewayName: input.virtualNetworkGatewayName,
          },
          input.body
        ),
    }),
    defineTool({
      name: "virtual_network_gateway_supported_vpn_devices",
      description: "XML list of supported VPN devices (VirtualNetworkGateways_SupportedVpnDevices).",
      method: "POST",
      path: GATEWAY_SUPPORTED_DEVICES_PATH,
      operationId: "VirtualNetworkGateways_SupportedVpnDevices",
      inputSchema: gatewaySchema,
      execute: (input): Promise<string> => client.supportedVpnDevices(input),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AzureClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AzureClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AzureClient());

export type { ClientOptions };
