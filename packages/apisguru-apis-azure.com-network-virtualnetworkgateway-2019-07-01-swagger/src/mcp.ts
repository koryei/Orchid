import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  UnsafeInputError,
  redactSecrets,
  type BgpPeerStatusListResult,
  type ConnectionResetSharedKey,
  type ConnectionSharedKey,
  type ClientOptions,
  type GatewayRouteListResult,
  type LocalNetworkGateway,
  type LocalNetworkGatewayListResult,
  type TagsObject,
  type VirtualNetworkGateway,
  type VirtualNetworkGatewayConnection,
  type VirtualNetworkGatewayConnectionListResult,
  type VirtualNetworkGatewayListConnectionsResult,
  type VirtualNetworkGatewayListResult,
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

/** Semantic MCP server exposing every operation of the Azure Virtual Network Gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2019-07-01-swagger";
const SERVER_VERSION = "2019-07-01";
const NET = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const MAX_INPUT_DEPTH = 16;
const MAX_INPUT_ENTRIES = 10_000;
const MAX_TEXT_LENGTH = 8192;
const MAX_ARRAY_LENGTH = 128;
const POLLUTED_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const UNSAFE_SEGMENT = /[\u0000-\u001f\u007f\\]|\.\.|%2e|%2f|%5c/i;

/**
 * Bounded, linear-time string schema: rejects traversal/CRLF markers and caps
 * length so no input can trigger catastrophic backtracking or giant payloads.
 */
const safeSegment = (what: string) =>
  z
    .string()
    .min(1)
    .max(128)
    .superRefine((value, ctx) => {
      if (UNSAFE_SEGMENT.test(value)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Unsafe characters in ${what}` });
      }
    });

const subscriptionId = safeSegment("subscription id")
  .optional()
  .describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = safeSegment("resource group name").describe("The Azure resource group name");
const connectionName = safeSegment("connection name").describe("The virtual network gateway connection name");
const gatewayName = safeSegment("gateway name").describe("The virtual network gateway name");
const localGatewayName = safeSegment("local gateway name").describe("The local network gateway name");

const scopeSchema = z.object({ subscriptionId, resourceGroupName }).strict();
const connectionKeySchema = z
  .object({ subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName: connectionName })
  .strict();
const gatewayKeySchema = z.object({ subscriptionId, resourceGroupName, virtualNetworkGatewayName: gatewayName }).strict();
const localGatewayKeySchema = z
  .object({ subscriptionId, resourceGroupName, localNetworkGatewayName: localGatewayName })
  .strict();

const shortText = z.string().max(MAX_TEXT_LENGTH);
const tagRecord = z.record(shortText).refine((tags) => Object.keys(tags).length <= MAX_ARRAY_LENGTH, {
  message: "Too many tags",
});
const tagsObject = z.object({ tags: tagRecord.optional() }).strict();
const addressSpace = z.object({ addressPrefixes: z.array(shortText).max(MAX_ARRAY_LENGTH).optional() }).strict();
const bgpSettings = z
  .object({
    asn: z.number().int().optional(),
    bgpPeeringAddress: shortText.optional(),
    peerWeight: z.number().int().optional(),
  })
  .strict();
const ipsecPolicy = z
  .object({
    saLifeTimeSeconds: z.number().int(),
    saDataSizeKilobytes: z.number().int(),
    ipsecEncryption: shortText,
    ipsecIntegrity: shortText,
    ikeEncryption: shortText,
    ikeIntegrity: shortText,
    dhGroup: shortText,
    pfsGroup: shortText,
  })
  .strict();
const vpnClientParameters = z
  .object({
    processorArchitecture: z.enum(["Amd64", "X86"]).optional(),
    authenticationMethod: z.enum(["EAPTLS", "EAPMSCHAPv2"]).optional(),
    radiusServerAuthCertificate: shortText.optional(),
    clientRootCertificates: z.array(shortText).max(MAX_ARRAY_LENGTH).optional(),
  })
  .strict();
const packetCaptureStart = z.object({ filterData: shortText.optional() }).strict();
const packetCaptureStop = z.object({ sasUrl: shortText.optional() }).strict();
const vpnDeviceScriptParameters = z
  .object({
    vendor: shortText.optional(),
    deviceFamily: shortText.optional(),
    firmwareVersion: shortText.optional(),
  })
  .strict();
const connectionSharedKey = z.object({ id: shortText.optional(), value: z.string().min(1).max(MAX_TEXT_LENGTH) }).strict();
const connectionResetSharedKey = z.object({ keyLength: z.number().int().min(1).max(128) }).strict();

const gatewayRef = z
  .object({
    id: shortText.optional(),
    location: shortText.optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .strict();

const connectionBody = z
  .object({
    id: shortText.optional(),
    name: shortText.optional(),
    type: shortText.optional(),
    location: shortText.optional(),
    tags: tagRecord.optional(),
    etag: shortText.optional(),
    properties: z
      .object({
        authorizationKey: shortText.optional(),
        virtualNetworkGateway1: gatewayRef,
        virtualNetworkGateway2: gatewayRef.optional(),
        localNetworkGateway2: gatewayRef.optional(),
        connectionType: z.enum(["IPsec", "Vnet2Vnet", "ExpressRoute", "VPNClient"]),
        connectionProtocol: z.enum(["IKEv2", "IKEv1"]).optional(),
        routingWeight: z.number().int().optional(),
        sharedKey: shortText.optional(),
        enableBgp: z.boolean().optional(),
        usePolicyBasedTrafficSelectors: z.boolean().optional(),
        ipsecPolicies: z.array(ipsecPolicy).max(MAX_ARRAY_LENGTH).optional(),
        expressRouteGatewayBypass: z.boolean().optional(),
        peer: z.object({ id: shortText.optional() }).strict().optional(),
      })
      .strict(),
  })
  .strict();

const localNetworkGatewayBody = z
  .object({
    id: shortText.optional(),
    name: shortText.optional(),
    type: shortText.optional(),
    location: shortText.optional(),
    tags: tagRecord.optional(),
    etag: shortText.optional(),
    properties: z
      .object({
        localNetworkAddressSpace: addressSpace.optional(),
        gatewayIpAddress: shortText.optional(),
        bgpSettings: bgpSettings.optional(),
        resourceGuid: shortText.optional(),
        provisioningState: shortText.optional(),
      })
      .strict(),
  })
  .strict();

const virtualNetworkGatewayBody = z
  .object({
    id: shortText.optional(),
    name: shortText.optional(),
    type: shortText.optional(),
    location: shortText.optional(),
    tags: tagRecord.optional(),
    etag: shortText.optional(),
    properties: z
      .object({
        ipConfigurations: z.array(z.record(z.unknown())).max(MAX_ARRAY_LENGTH).optional(),
        gatewayType: z.enum(["Vpn", "ExpressRoute"]).optional(),
        vpnType: z.enum(["PolicyBased", "RouteBased"]).optional(),
        vpnGatewayGeneration: z.enum(["None", "Generation1", "Generation2"]).optional(),
        enableBgp: z.boolean().optional(),
        activeActive: z.boolean().optional(),
        gatewayDefaultSite: z.object({ id: shortText.optional() }).strict().optional(),
        sku: z
          .object({ name: shortText.optional(), tier: shortText.optional(), capacity: z.number().int().optional() })
          .strict()
          .optional(),
        vpnClientConfiguration: z.record(z.unknown()).optional(),
        bgpSettings: bgpSettings.optional(),
        customRoutes: addressSpace.optional(),
        resourceGuid: shortText.optional(),
        provisioningState: shortText.optional(),
      })
      .strict(),
  })
  .strict();

/**
 * Iterative (non-recursive) hostile-input guard: rejects `__proto__`,
 * `constructor` and `prototype` keys at any depth, enforces depth and total
 * entry budgets, and refuses cyclic structures without ever blowing the stack.
 */
export function assertSafeToolInput(input: unknown): void {
  const stack: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  const seen = new WeakSet<object>();
  let entries = 0;
  while (stack.length > 0) {
    const next = stack.pop();
    if (!next) break;
    const { value, depth } = next;
    if (value === null || typeof value !== "object") continue;
    if (depth > MAX_INPUT_DEPTH) {
      throw new UnsafeInputError("Deeply nested tool input rejected");
    }
    if (seen.has(value)) {
      throw new UnsafeInputError("Cyclic tool input rejected");
    }
    seen.add(value);
    const pairs: readonly (readonly [string, unknown])[] = Array.isArray(value)
      ? value.map((item) => [String(item), item] as const)
      : Object.entries(value);
    entries += pairs.length;
    if (entries > MAX_INPUT_ENTRIES) {
      throw new UnsafeInputError("Tool input exceeds the maximum size");
    }
    for (const [key, item] of pairs) {
      if (POLLUTED_KEYS.has(key)) {
        throw new UnsafeInputError("Prototype pollution attempt rejected");
      }
      stack.push({ value: item, depth: depth + 1 });
    }
  }
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  const clipped = text.length > MAX_TEXT_LENGTH ? text.slice(0, MAX_TEXT_LENGTH) : text;
  return { content: [{ type: "text", text: clipped }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

async function execute<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  run: (parsed: z.infer<Schema>) => Promise<unknown>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    assertSafeToolInput(input);
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await run(parsed));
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
  schema: Schema;
  run: (input: z.infer<Schema>) => Promise<unknown>;
}

function makeTool<Schema extends z.ZodTypeAny>(def: ToolDefinition<Schema>): McpTool<Schema> {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.schema,
    handler: (input) => execute(def.schema, input, def.run),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool({
      name: "virtual_network_gateway_connections_list",
      description: "List every virtual network gateway connection in a resource group.",
      method: "GET",
      path: `${NET}/connections`,
      operationId: "VirtualNetworkGatewayConnections_List",
      schema: scopeSchema,
      run: (parsed): Promise<VirtualNetworkGatewayConnectionListResult> => client.listConnections(parsed),
    }),
    makeTool({
      name: "virtual_network_gateway_connections_delete",
      description: "Delete a virtual network gateway connection.",
      method: "DELETE",
      path: `${NET}/connections/{virtualNetworkGatewayConnectionName}`,
      operationId: "VirtualNetworkGatewayConnections_Delete",
      schema: connectionKeySchema,
      run: async (parsed): Promise<void> => {
        await client.deleteConnection(parsed);
      },
    }),
    makeTool({
      name: "virtual_network_gateway_connections_get",
      description: "Get a virtual network gateway connection by name.",
      method: "GET",
      path: `${NET}/connections/{virtualNetworkGatewayConnectionName}`,
      operationId: "VirtualNetworkGatewayConnections_Get",
      schema: connectionKeySchema,
      run: (parsed): Promise<VirtualNetworkGatewayConnection> => client.getConnection(parsed),
    }),
    makeTool({
      name: "virtual_network_gateway_connections_update_tags",
      description: "Update the tags of a virtual network gateway connection.",
      method: "PATCH",
      path: `${NET}/connections/{virtualNetworkGatewayConnectionName}`,
      operationId: "VirtualNetworkGatewayConnections_UpdateTags",
      schema: connectionKeySchema.extend({ body: tagsObject }).strict(),
      run: (parsed): Promise<VirtualNetworkGatewayConnection> =>
        client.updateConnectionTags(parsed, parsed.body as TagsObject),
    }),
    makeTool({
      name: "virtual_network_gateway_connections_create_or_update",
      description: "Create or update a virtual network gateway connection.",
      method: "PUT",
      path: `${NET}/connections/{virtualNetworkGatewayConnectionName}`,
      operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate",
      schema: connectionKeySchema.extend({ body: connectionBody }).strict(),
      run: (parsed): Promise<VirtualNetworkGatewayConnection> =>
        client.createOrUpdateConnection(parsed, parsed.body as VirtualNetworkGatewayConnection),
    }),
    makeTool({
      name: "virtual_network_gateway_connections_get_shared_key",
      description: "Read the shared key of a virtual network gateway connection.",
      method: "GET",
      path: `${NET}/connections/{virtualNetworkGatewayConnectionName}/sharedkey`,
      operationId: "VirtualNetworkGatewayConnections_GetSharedKey",
      schema: connectionKeySchema,
      run: (parsed): Promise<ConnectionSharedKey> => client.getConnectionSharedKey(parsed),
    }),
    makeTool({
      name: "virtual_network_gateway_connections_set_shared_key",
      description: "Set the shared key of a virtual network gateway connection.",
      method: "PUT",
      path: `${NET}/connections/{virtualNetworkGatewayConnectionName}/sharedkey`,
      operationId: "VirtualNetworkGatewayConnections_SetSharedKey",
      schema: connectionKeySchema.extend({ body: connectionSharedKey }).strict(),
      run: (parsed): Promise<ConnectionSharedKey> =>
        client.setConnectionSharedKey(parsed, parsed.body as ConnectionSharedKey),
    }),
    makeTool({
      name: "virtual_network_gateway_connections_reset_shared_key",
      description: "Reset the shared key of a virtual network gateway connection.",
      method: "POST",
      path: `${NET}/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset`,
      operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
      schema: connectionKeySchema.extend({ body: connectionResetSharedKey }).strict(),
      run: (parsed): Promise<ConnectionResetSharedKey> =>
        client.resetConnectionSharedKey(parsed, parsed.body as ConnectionResetSharedKey),
    }),
    makeTool({
      name: "virtual_network_gateway_connections_start_packet_capture",
      description: "Start packet capture on a virtual network gateway connection.",
      method: "POST",
      path: `${NET}/connections/{virtualNetworkGatewayConnectionName}/startPacketCapture`,
      operationId: "VirtualNetworkGatewayConnections_StartPacketCapture",
      schema: connectionKeySchema.extend({ body: packetCaptureStart.optional() }).strict(),
      run: (parsed): Promise<string> => client.startConnectionPacketCapture(parsed, parsed.body),
    }),
    makeTool({
      name: "virtual_network_gateway_connections_stop_packet_capture",
      description: "Stop packet capture on a virtual network gateway connection.",
      method: "POST",
      path: `${NET}/connections/{virtualNetworkGatewayConnectionName}/stopPacketCapture`,
      operationId: "VirtualNetworkGatewayConnections_StopPacketCapture",
      schema: connectionKeySchema.extend({ body: packetCaptureStop }).strict(),
      run: (parsed): Promise<string> => client.stopConnectionPacketCapture(parsed, parsed.body),
    }),
    makeTool({
      name: "virtual_network_gateways_vpn_device_configuration_script",
      description: "Generate a VPN device configuration script for a connection.",
      method: "POST",
      path: `${NET}/connections/{virtualNetworkGatewayConnectionName}/vpndeviceconfigurationscript`,
      operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript",
      schema: connectionKeySchema.extend({ body: vpnDeviceScriptParameters }).strict(),
      run: (parsed): Promise<string> => client.vpnDeviceConfigurationScript(parsed, parsed.body),
    }),
    makeTool({
      name: "local_network_gateways_list",
      description: "List the local network gateways of a resource group.",
      method: "GET",
      path: `${NET}/localNetworkGateways`,
      operationId: "LocalNetworkGateways_List",
      schema: scopeSchema,
      run: (parsed): Promise<LocalNetworkGatewayListResult> => client.listLocalNetworkGateways(parsed),
    }),
    makeTool({
      name: "local_network_gateways_delete",
      description: "Delete a local network gateway.",
      method: "DELETE",
      path: `${NET}/localNetworkGateways/{localNetworkGatewayName}`,
      operationId: "LocalNetworkGateways_Delete",
      schema: localGatewayKeySchema,
      run: async (parsed): Promise<void> => {
        await client.deleteLocalNetworkGateway(parsed);
      },
    }),
    makeTool({
      name: "local_network_gateways_get",
      description: "Get a local network gateway by name.",
      method: "GET",
      path: `${NET}/localNetworkGateways/{localNetworkGatewayName}`,
      operationId: "LocalNetworkGateways_Get",
      schema: localGatewayKeySchema,
      run: (parsed): Promise<LocalNetworkGateway> => client.getLocalNetworkGateway(parsed),
    }),
    makeTool({
      name: "local_network_gateways_update_tags",
      description: "Update the tags of a local network gateway.",
      method: "PATCH",
      path: `${NET}/localNetworkGateways/{localNetworkGatewayName}`,
      operationId: "LocalNetworkGateways_UpdateTags",
      schema: localGatewayKeySchema.extend({ body: tagsObject }).strict(),
      run: (parsed): Promise<LocalNetworkGateway> =>
        client.updateLocalNetworkGatewayTags(parsed, parsed.body as TagsObject),
    }),
    makeTool({
      name: "local_network_gateways_create_or_update",
      description: "Create or update a local network gateway.",
      method: "PUT",
      path: `${NET}/localNetworkGateways/{localNetworkGatewayName}`,
      operationId: "LocalNetworkGateways_CreateOrUpdate",
      schema: localGatewayKeySchema.extend({ body: localNetworkGatewayBody }).strict(),
      run: (parsed): Promise<LocalNetworkGateway> =>
        client.createOrUpdateLocalNetworkGateway(parsed, parsed.body as LocalNetworkGateway),
    }),
    makeTool({
      name: "virtual_network_gateways_list",
      description: "List the virtual network gateways of a resource group.",
      method: "GET",
      path: `${NET}/virtualNetworkGateways`,
      operationId: "VirtualNetworkGateways_List",
      schema: scopeSchema,
      run: (parsed): Promise<VirtualNetworkGatewayListResult> => client.listVirtualNetworkGateways(parsed),
    }),
    makeTool({
      name: "virtual_network_gateways_delete",
      description: "Delete a virtual network gateway.",
      method: "DELETE",
      path: `${NET}/virtualNetworkGateways/{virtualNetworkGatewayName}`,
      operationId: "VirtualNetworkGateways_Delete",
      schema: gatewayKeySchema,
      run: async (parsed): Promise<void> => {
        await client.deleteVirtualNetworkGateway(parsed);
      },
    }),
    makeTool({
      name: "virtual_network_gateways_get",
      description: "Get a virtual network gateway by name.",
      method: "GET",
      path: `${NET}/virtualNetworkGateways/{virtualNetworkGatewayName}`,
      operationId: "VirtualNetworkGateways_Get",
      schema: gatewayKeySchema,
      run: (parsed): Promise<VirtualNetworkGateway> => client.getVirtualNetworkGateway(parsed),
    }),
    makeTool({
      name: "virtual_network_gateways_update_tags",
      description: "Update the tags of a virtual network gateway.",
      method: "PATCH",
      path: `${NET}/virtualNetworkGateways/{virtualNetworkGatewayName}`,
      operationId: "VirtualNetworkGateways_UpdateTags",
      schema: gatewayKeySchema.extend({ body: tagsObject }).strict(),
      run: (parsed): Promise<VirtualNetworkGateway> =>
        client.updateVirtualNetworkGatewayTags(parsed, parsed.body as TagsObject),
    }),
    makeTool({
      name: "virtual_network_gateways_create_or_update",
      description: "Create or update a virtual network gateway.",
      method: "PUT",
      path: `${NET}/virtualNetworkGateways/{virtualNetworkGatewayName}`,
      operationId: "VirtualNetworkGateways_CreateOrUpdate",
      schema: gatewayKeySchema.extend({ body: virtualNetworkGatewayBody }).strict(),
      run: (parsed): Promise<VirtualNetworkGateway> =>
        client.createOrUpdateVirtualNetworkGateway(parsed, parsed.body as VirtualNetworkGateway),
    }),
    makeTool({
      name: "virtual_network_gateways_list_connections",
      description: "List the connections attached to a virtual network gateway.",
      method: "GET",
      path: `${NET}/virtualNetworkGateways/{virtualNetworkGatewayName}/connections`,
      operationId: "VirtualNetworkGateways_ListConnections",
      schema: gatewayKeySchema,
      run: (parsed): Promise<VirtualNetworkGatewayListConnectionsResult> =>
        client.listVirtualNetworkGatewayConnections(parsed),
    }),
    makeTool({
      name: "virtual_network_gateways_generate_vpn_client_package",
      description: "Generate a VPN client package for a P2S client of the gateway.",
      method: "POST",
      path: `${NET}/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage`,
      operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
      schema: gatewayKeySchema.extend({ body: vpnClientParameters }).strict(),
      run: (parsed): Promise<string> => client.generateVpnClientPackage(parsed, parsed.body),
    }),
    makeTool({
      name: "virtual_network_gateways_generate_vpn_profile",
      description: "Generate a VPN profile for a P2S client of the gateway.",
      method: "POST",
      path: `${NET}/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnprofile`,
      operationId: "VirtualNetworkGateways_GenerateVpnProfile",
      schema: gatewayKeySchema.extend({ body: vpnClientParameters }).strict(),
      run: (parsed): Promise<string> => client.generateVpnProfile(parsed, parsed.body),
    }),
    makeTool({
      name: "virtual_network_gateways_get_advertised_routes",
      description: "List the routes the virtual network gateway advertises to a peer.",
      method: "POST",
      path: `${NET}/virtualNetworkGateways/{virtualNetworkGatewayName}/getAdvertisedRoutes`,
      operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
      schema: gatewayKeySchema
        .extend({ peer: z.string().min(1).max(64).describe("The IP address of the peer") })
        .strict(),
      run: (parsed): Promise<GatewayRouteListResult> => client.getAdvertisedRoutes(parsed, parsed.peer),
    }),
    makeTool({
      name: "virtual_network_gateways_get_bgp_peer_status",
      description: "Retrieve the status of all BGP peers of the gateway.",
      method: "POST",
      path: `${NET}/virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus`,
      operationId: "VirtualNetworkGateways_GetBgpPeerStatus",
      schema: gatewayKeySchema
        .extend({ peer: z.string().max(64).optional().describe("The IP address of the peer") })
        .strict(),
      run: (parsed): Promise<BgpPeerStatusListResult> => client.getBgpPeerStatus(parsed, parsed.peer),
    }),
    makeTool({
      name: "virtual_network_gateways_get_learned_routes",
      description: "List the routes the virtual network gateway has learned.",
      method: "POST",
      path: `${NET}/virtualNetworkGateways/{virtualNetworkGatewayName}/getLearnedRoutes`,
      operationId: "VirtualNetworkGateways_GetLearnedRoutes",
      schema: gatewayKeySchema,
      run: (parsed): Promise<GatewayRouteListResult> => client.getLearnedRoutes(parsed),
    }),
    makeTool({
      name: "virtual_network_gateways_get_vpn_client_connection_health",
      description: "Get VPN client connection health details for P2S clients of the gateway.",
      method: "POST",
      path: `${NET}/virtualNetworkGateways/{virtualNetworkGatewayName}/getVpnClientConnectionHealth`,
      operationId: "VirtualNetworkGateways_GetVpnclientConnectionHealth",
      schema: gatewayKeySchema,
      run: (parsed): Promise<VpnClientConnectionHealthDetailListResult> => client.getVpnClientConnectionHealth(parsed),
    }),
    makeTool({
      name: "virtual_network_gateways_get_vpn_client_ipsec_parameters",
      description: "Read the VPN client IPSec policy of a P2S gateway.",
      method: "POST",
      path: `${NET}/virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnclientipsecparameters`,
      operationId: "VirtualNetworkGateways_GetVpnclientIpsecParameters",
      schema: gatewayKeySchema,
      run: (parsed): Promise<VpnClientIPsecParameters> => client.getVpnClientIpsecParameters(parsed),
    }),
    makeTool({
      name: "virtual_network_gateways_get_vpn_profile_package_url",
      description: "Get the pre-generated VPN profile package URL of the gateway.",
      method: "POST",
      path: `${NET}/virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnprofilepackageurl`,
      operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl",
      schema: gatewayKeySchema,
      run: (parsed): Promise<string> => client.getVpnProfilePackageUrl(parsed),
    }),
    makeTool({
      name: "virtual_network_gateways_reset",
      description: "Reset the primary instance of a virtual network gateway.",
      method: "POST",
      path: `${NET}/virtualNetworkGateways/{virtualNetworkGatewayName}/reset`,
      operationId: "VirtualNetworkGateways_Reset",
      schema: gatewayKeySchema
        .extend({ gatewayVip: z.string().max(64).optional().describe("VIP of the active-active gateway instance") })
        .strict(),
      run: (parsed): Promise<VirtualNetworkGateway> => client.resetVirtualNetworkGateway(parsed, parsed.gatewayVip),
    }),
    makeTool({
      name: "virtual_network_gateways_reset_vpn_client_shared_key",
      description: "Reset the VPN client shared key of the virtual network gateway.",
      method: "POST",
      path: `${NET}/virtualNetworkGateways/{virtualNetworkGatewayName}/resetvpnclientsharedkey`,
      operationId: "VirtualNetworkGateways_ResetVpnClientSharedKey",
      schema: gatewayKeySchema,
      run: async (parsed): Promise<void> => {
        await client.resetVpnClientSharedKey(parsed);
      },
    }),
    makeTool({
      name: "virtual_network_gateways_set_vpn_client_ipsec_parameters",
      description: "Set the VPN client IPSec policy of a P2S gateway.",
      method: "POST",
      path: `${NET}/virtualNetworkGateways/{virtualNetworkGatewayName}/setvpnclientipsecparameters`,
      operationId: "VirtualNetworkGateways_SetVpnclientIpsecParameters",
      schema: gatewayKeySchema.extend({ body: ipsecPolicy }).strict(),
      run: (parsed): Promise<VpnClientIPsecParameters> =>
        client.setVpnClientIpsecParameters(parsed, parsed.body as VpnClientIPsecParameters),
    }),
    makeTool({
      name: "virtual_network_gateways_start_packet_capture",
      description: "Start packet capture on a virtual network gateway.",
      method: "POST",
      path: `${NET}/virtualNetworkGateways/{virtualNetworkGatewayName}/startPacketCapture`,
      operationId: "VirtualNetworkGateways_StartPacketCapture",
      schema: gatewayKeySchema.extend({ body: packetCaptureStart.optional() }).strict(),
      run: (parsed): Promise<string> => client.startVirtualNetworkGatewayPacketCapture(parsed, parsed.body),
    }),
    makeTool({
      name: "virtual_network_gateways_stop_packet_capture",
      description: "Stop packet capture on a virtual network gateway.",
      method: "POST",
      path: `${NET}/virtualNetworkGateways/{virtualNetworkGatewayName}/stopPacketCapture`,
      operationId: "VirtualNetworkGateways_StopPacketCapture",
      schema: gatewayKeySchema.extend({ body: packetCaptureStop }).strict(),
      run: (parsed): Promise<string> => client.stopVirtualNetworkGatewayPacketCapture(parsed, parsed.body),
    }),
    makeTool({
      name: "virtual_network_gateways_supported_vpn_devices",
      description: "Get the XML representation of the supported VPN devices.",
      method: "POST",
      path: `${NET}/virtualNetworkGateways/{virtualNetworkGatewayName}/supportedvpndevices`,
      operationId: "VirtualNetworkGateways_SupportedVpnDevices",
      schema: gatewayKeySchema,
      run: (parsed): Promise<string> => client.supportedVpnDevices(parsed),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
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
