import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BgpPeerStatusListResult,
  type ClientOptions,
  type ConnectionResetSharedKey,
  type ConnectionSharedKey,
  type GatewayRouteListResult,
  type LocalNetworkGateway,
  type LocalNetworkGatewayListResult,
  type VirtualNetworkGateway,
  type VirtualNetworkGatewayConnection,
  type VirtualNetworkGatewayConnectionListResult,
  type VirtualNetworkGatewayListConnectionsResult,
  type VirtualNetworkGatewayListResult,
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

/** Semantic MCP server exposing every operation of the Virtual Network Gateway RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2018-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const CONNECTIONS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections";
const CONNECTION = `${CONNECTIONS}/{virtualNetworkGatewayConnectionName}`;
const LOCAL_GATEWAYS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways";
const LOCAL_GATEWAY = `${LOCAL_GATEWAYS}/{localNetworkGatewayName}`;
const GATEWAYS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways";
const GATEWAY = `${GATEWAYS}/{virtualNetworkGatewayName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-07-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const connectionNameSchema = z
  .string()
  .min(1)
  .describe("The name of the virtual network gateway connection");

const localGatewayNameSchema = z
  .string()
  .min(1)
  .describe("The name of the local network gateway");

const gatewayNameSchema = z
  .string()
  .min(1)
  .describe("The name of the virtual network gateway");

const tagsSchema = z
  .record(z.string())
  .optional()
  .describe("Resource tags");

const resourceBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    tags: tagsSchema,
    properties: z.record(z.unknown()).optional(),
  })
  .describe("ARM resource payload");

const tagsBodySchema = z
  .object({ tags: tagsSchema })
  .describe("Tags object for patch operations");

const scopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayConnectionName: connectionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const localGatewayScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    localNetworkGatewayName: localGatewayNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const gatewayScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayName: gatewayNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const vpnClientParametersSchema = z
  .object({
    authenticationMethod: z.enum(["EAPTLS", "EAPMSCHAPv2"]).optional(),
    clientRootCertificates: z.array(z.string()).optional(),
    processorArchitecture: z.enum(["Amd64", "X86"]).optional(),
    radiusServerAuthCertificate: z.string().optional(),
  })
  .strict();

const vpnDeviceScriptParametersSchema = z
  .object({
    deviceFamily: z.string().optional(),
    firmwareVersion: z.string().optional(),
    vendor: z.string().optional(),
  })
  .strict();

const ipsecParametersSchema = z
  .object({
    saLifeTimeSeconds: z.number().int(),
    saDataSizeKilobytes: z.number().int(),
    ipsecEncryption: z.string().min(1),
    ipsecIntegrity: z.string().min(1),
    ikeEncryption: z.string().min(1),
    ikeIntegrity: z.string().min(1),
    dhGroup: z.string().min(1),
    pfsGroup: z.string().min(1),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
  }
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

function tool<Schema extends z.ZodTypeAny, Out>(
  meta: {
    name: string;
    description: string;
    method: string;
    path: string;
    operationId: string;
  },
  inputSchema: Schema,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): McpTool<Schema> {
  return {
    ...meta,
    inputSchema,
    handler: (input: unknown) => run(inputSchema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    tool(
      {
        name: "connections_list",
        description: "Retrieves all virtual network gateway connections in a resource group.",
        method: "GET",
        path: CONNECTIONS,
        operationId: "VirtualNetworkGatewayConnections_List",
      },
      scopeSchema,
      (p): Promise<VirtualNetworkGatewayConnectionListResult> =>
        client.virtualNetworkGatewayConnectionsList(p)
    ),
    tool(
      {
        name: "connections_get",
        description: "Gets the specified virtual network gateway connection by resource group.",
        method: "GET",
        path: CONNECTION,
        operationId: "VirtualNetworkGatewayConnections_Get",
      },
      connectionScopeSchema,
      (p): Promise<VirtualNetworkGatewayConnection> =>
        client.virtualNetworkGatewayConnectionsGet(p)
    ),
    tool(
      {
        name: "connections_create_or_update",
        description: "Creates or updates a virtual network gateway connection in a resource group.",
        method: "PUT",
        path: CONNECTION,
        operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate",
      },
      connectionScopeSchema.extend({ body: resourceBodySchema }),
      (p): Promise<VirtualNetworkGatewayConnection> =>
        client.virtualNetworkGatewayConnectionsCreateOrUpdate(p)
    ),
    tool(
      {
        name: "connections_update_tags",
        description: "Updates the tags of a virtual network gateway connection.",
        method: "PATCH",
        path: CONNECTION,
        operationId: "VirtualNetworkGatewayConnections_UpdateTags",
      },
      connectionScopeSchema.extend({ body: tagsBodySchema }),
      (p): Promise<VirtualNetworkGatewayConnection> =>
        client.virtualNetworkGatewayConnectionsUpdateTags(p)
    ),
    tool(
      {
        name: "connections_delete",
        description: "Deletes the specified virtual network gateway connection.",
        method: "DELETE",
        path: CONNECTION,
        operationId: "VirtualNetworkGatewayConnections_Delete",
      },
      connectionScopeSchema,
      (p): Promise<void> => client.virtualNetworkGatewayConnectionsDelete(p)
    ),
    tool(
      {
        name: "connections_get_shared_key",
        description: "Retrieves the shared key of a virtual network gateway connection.",
        method: "GET",
        path: `${CONNECTION}/sharedkey`,
        operationId: "VirtualNetworkGatewayConnections_GetSharedKey",
      },
      connectionScopeSchema,
      (p): Promise<ConnectionSharedKey> => client.virtualNetworkGatewayConnectionsGetSharedKey(p)
    ),
    tool(
      {
        name: "connections_set_shared_key",
        description: "Sets the shared key of a virtual network gateway connection.",
        method: "PUT",
        path: `${CONNECTION}/sharedkey`,
        operationId: "VirtualNetworkGatewayConnections_SetSharedKey",
      },
      connectionScopeSchema.extend({
        body: z.object({ id: z.string().optional(), value: z.string().min(1) }),
      }),
      (p): Promise<ConnectionSharedKey> => client.virtualNetworkGatewayConnectionsSetSharedKey(p)
    ),
    tool(
      {
        name: "connections_reset_shared_key",
        description: "Resets the shared key of a virtual network gateway connection.",
        method: "POST",
        path: `${CONNECTION}/sharedkey/reset`,
        operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
      },
      connectionScopeSchema.extend({
        body: z.object({ keyLength: z.number().int().min(1).max(128) }),
      }),
      (p): Promise<ConnectionResetSharedKey> =>
        client.virtualNetworkGatewayConnectionsResetSharedKey(p)
    ),
    tool(
      {
        name: "vpn_device_configuration_script",
        description: "Gets an XML representation of the VPN device configuration script.",
        method: "POST",
        path: `${CONNECTION}/vpndeviceconfigurationscript`,
        operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript",
      },
      connectionScopeSchema.extend({ body: vpnDeviceScriptParametersSchema }),
      (p): Promise<string> => client.virtualNetworkGatewaysVpnDeviceConfigurationScript(p)
    ),
    tool(
      {
        name: "local_gateways_list",
        description: "Gets all the local network gateways in a resource group.",
        method: "GET",
        path: LOCAL_GATEWAYS,
        operationId: "LocalNetworkGateways_List",
      },
      scopeSchema,
      (p): Promise<LocalNetworkGatewayListResult> => client.localNetworkGatewaysList(p)
    ),
    tool(
      {
        name: "local_gateways_get",
        description: "Gets the specified local network gateway in a resource group.",
        method: "GET",
        path: LOCAL_GATEWAY,
        operationId: "LocalNetworkGateways_Get",
      },
      localGatewayScopeSchema,
      (p): Promise<LocalNetworkGateway> => client.localNetworkGatewaysGet(p)
    ),
    tool(
      {
        name: "local_gateways_create_or_update",
        description: "Creates or updates a local network gateway in the specified resource group.",
        method: "PUT",
        path: LOCAL_GATEWAY,
        operationId: "LocalNetworkGateways_CreateOrUpdate",
      },
      localGatewayScopeSchema.extend({ body: resourceBodySchema }),
      (p): Promise<LocalNetworkGateway> => client.localNetworkGatewaysCreateOrUpdate(p)
    ),
    tool(
      {
        name: "local_gateways_update_tags",
        description: "Updates the tags of a local network gateway.",
        method: "PATCH",
        path: LOCAL_GATEWAY,
        operationId: "LocalNetworkGateways_UpdateTags",
      },
      localGatewayScopeSchema.extend({ body: tagsBodySchema }),
      (p): Promise<LocalNetworkGateway> => client.localNetworkGatewaysUpdateTags(p)
    ),
    tool(
      {
        name: "local_gateways_delete",
        description: "Deletes the specified local network gateway.",
        method: "DELETE",
        path: LOCAL_GATEWAY,
        operationId: "LocalNetworkGateways_Delete",
      },
      localGatewayScopeSchema,
      (p): Promise<void> => client.localNetworkGatewaysDelete(p)
    ),
    tool(
      {
        name: "gateways_list",
        description: "Gets all virtual network gateways by resource group.",
        method: "GET",
        path: GATEWAYS,
        operationId: "VirtualNetworkGateways_List",
      },
      scopeSchema,
      (p): Promise<VirtualNetworkGatewayListResult> => client.virtualNetworkGatewaysList(p)
    ),
    tool(
      {
        name: "gateways_get",
        description: "Gets the specified virtual network gateway by resource group.",
        method: "GET",
        path: GATEWAY,
        operationId: "VirtualNetworkGateways_Get",
      },
      gatewayScopeSchema,
      (p): Promise<VirtualNetworkGateway> => client.virtualNetworkGatewaysGet(p)
    ),
    tool(
      {
        name: "gateways_create_or_update",
        description: "Creates or updates a virtual network gateway in the specified resource group.",
        method: "PUT",
        path: GATEWAY,
        operationId: "VirtualNetworkGateways_CreateOrUpdate",
      },
      gatewayScopeSchema.extend({ body: resourceBodySchema }),
      (p): Promise<VirtualNetworkGateway> => client.virtualNetworkGatewaysCreateOrUpdate(p)
    ),
    tool(
      {
        name: "gateways_update_tags",
        description: "Updates the tags of a virtual network gateway.",
        method: "PATCH",
        path: GATEWAY,
        operationId: "VirtualNetworkGateways_UpdateTags",
      },
      gatewayScopeSchema.extend({ body: tagsBodySchema }),
      (p): Promise<VirtualNetworkGateway> => client.virtualNetworkGatewaysUpdateTags(p)
    ),
    tool(
      {
        name: "gateways_delete",
        description: "Deletes the specified virtual network gateway.",
        method: "DELETE",
        path: GATEWAY,
        operationId: "VirtualNetworkGateways_Delete",
      },
      gatewayScopeSchema,
      (p): Promise<void> => client.virtualNetworkGatewaysDelete(p)
    ),
    tool(
      {
        name: "gateways_list_connections",
        description: "Gets all the connections in a virtual network gateway.",
        method: "GET",
        path: `${GATEWAY}/connections`,
        operationId: "VirtualNetworkGateways_ListConnections",
      },
      gatewayScopeSchema,
      (p): Promise<VirtualNetworkGatewayListConnectionsResult> =>
        client.virtualNetworkGatewaysListConnections(p)
    ),
    tool(
      {
        name: "gateways_generate_vpn_client_package",
        description: "Generates a VPN client package for a P2S client of the gateway.",
        method: "POST",
        path: `${GATEWAY}/generatevpnclientpackage`,
        operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
      },
      gatewayScopeSchema.extend({ body: vpnClientParametersSchema }),
      (p): Promise<string> => client.virtualNetworkGatewaysGeneratevpnclientpackage(p)
    ),
    tool(
      {
        name: "gateways_generate_vpn_profile",
        description: "Generates a VPN profile for a P2S client of the gateway.",
        method: "POST",
        path: `${GATEWAY}/generatevpnprofile`,
        operationId: "VirtualNetworkGateways_GenerateVpnProfile",
      },
      gatewayScopeSchema.extend({ body: vpnClientParametersSchema }),
      (p): Promise<string> => client.virtualNetworkGatewaysGenerateVpnProfile(p)
    ),
    tool(
      {
        name: "gateways_get_advertised_routes",
        description: "Retrieves the routes the gateway is advertising to the specified peer.",
        method: "POST",
        path: `${GATEWAY}/getAdvertisedRoutes`,
        operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
      },
      gatewayScopeSchema.extend({ peer: z.string().min(1) }),
      (p): Promise<GatewayRouteListResult> => client.virtualNetworkGatewaysGetAdvertisedRoutes(p)
    ),
    tool(
      {
        name: "gateways_get_bgp_peer_status",
        description: "Retrieves the status of all BGP peers.",
        method: "POST",
        path: `${GATEWAY}/getBgpPeerStatus`,
        operationId: "VirtualNetworkGateways_GetBgpPeerStatus",
      },
      gatewayScopeSchema.extend({ peer: z.string().optional() }),
      (p): Promise<BgpPeerStatusListResult> => client.virtualNetworkGatewaysGetBgpPeerStatus(p)
    ),
    tool(
      {
        name: "gateways_get_learned_routes",
        description: "Retrieves the routes the gateway has learned, including BGP peers.",
        method: "POST",
        path: `${GATEWAY}/getLearnedRoutes`,
        operationId: "VirtualNetworkGateways_GetLearnedRoutes",
      },
      gatewayScopeSchema,
      (p): Promise<GatewayRouteListResult> => client.virtualNetworkGatewaysGetLearnedRoutes(p)
    ),
    tool(
      {
        name: "gateways_get_vpn_client_ipsec_parameters",
        description: "Retrieves the VPN client IPSec policy for a P2S client of the gateway.",
        method: "POST",
        path: `${GATEWAY}/getvpnclientipsecparameters`,
        operationId: "VirtualNetworkGateways_GetVpnclientIpsecParameters",
      },
      gatewayScopeSchema,
      (p): Promise<VpnClientIPsecParameters> =>
        client.virtualNetworkGatewaysGetVpnclientIpsecParameters(p)
    ),
    tool(
      {
        name: "gateways_get_vpn_profile_package_url",
        description: "Gets the pre-generated VPN profile package URL for a P2S client.",
        method: "POST",
        path: `${GATEWAY}/getvpnprofilepackageurl`,
        operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl",
      },
      gatewayScopeSchema,
      (p): Promise<string> => client.virtualNetworkGatewaysGetVpnProfilePackageUrl(p)
    ),
    tool(
      {
        name: "gateways_reset",
        description: "Resets the primary of the virtual network gateway.",
        method: "POST",
        path: `${GATEWAY}/reset`,
        operationId: "VirtualNetworkGateways_Reset",
      },
      gatewayScopeSchema.extend({ gatewayVip: z.string().optional() }),
      (p): Promise<VirtualNetworkGateway> => client.virtualNetworkGatewaysReset(p)
    ),
    tool(
      {
        name: "gateways_set_vpn_client_ipsec_parameters",
        description: "Sets the VPN client IPSec policy for a P2S client of the gateway.",
        method: "POST",
        path: `${GATEWAY}/setvpnclientipsecparameters`,
        operationId: "VirtualNetworkGateways_SetVpnclientIpsecParameters",
      },
      gatewayScopeSchema.extend({ body: ipsecParametersSchema }),
      (p): Promise<VpnClientIPsecParameters> =>
        client.virtualNetworkGatewaysSetVpnclientIpsecParameters(p)
    ),
    tool(
      {
        name: "gateways_supported_vpn_devices",
        description: "Gets an XML representation of the supported VPN devices.",
        method: "POST",
        path: `${GATEWAY}/supportedvpndevices`,
        operationId: "VirtualNetworkGateways_SupportedVpnDevices",
      },
      gatewayScopeSchema,
      (p): Promise<string> => client.virtualNetworkGatewaysSupportedVpnDevices(p)
    ),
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
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return entry.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
