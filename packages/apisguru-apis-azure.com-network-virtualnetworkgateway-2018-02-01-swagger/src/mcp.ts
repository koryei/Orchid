import { z } from "zod";
import {
  ApiError,
  VirtualNetworkGatewayClient,
  redactSecrets,
  type BgpPeerStatusListResult,
  type ConnectionResetSharedKey,
  type ConnectionSharedKey,
  type GatewayRouteListResult,
  type LocalNetworkGateway,
  type LocalNetworkGatewayListResult,
  type OperationOutcome,
  type TagsObject,
  type VirtualNetworkGateway,
  type VirtualNetworkGatewayConnection,
  type VirtualNetworkGatewayConnectionListResult,
  type VirtualNetworkGatewayListConnectionsResult,
  type VirtualNetworkGatewayListResult,
  type VpnClientIPsecParameters,
  type VpnClientParameters,
  type VpnDeviceScriptParameters,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2018-02-01-swagger";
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

const MAX_NAME_LENGTH = 256;
const MAX_TEXT_LENGTH = 2048;
const MAX_ARRAY_LENGTH = 64;

const TRAVERSAL_PATTERN = /(^|[\\/])\.\.?([\\/]|$)|%2e|%2f|%5c|\.\./i;
const CONTROL_PATTERN = /[\r\n\u0000]/;
const POLLUTING_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const SECRET_SHAPE = /bearer\s+[^\s"',;]+/gi;

/** Bounded, single-line, traversal-free string for a path parameter. */
function safeSegment(what: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(MAX_NAME_LENGTH)
    .refine((value) => !CONTROL_PATTERN.test(value), { message: `${what} must be a single line.` })
    .refine((value) => !TRAVERSAL_PATTERN.test(value), { message: `${what} contains an unsafe path segment.` });
}

/** Bounded free-text string (no CRLF smuggling). */
function safeText(what: string): z.ZodType<string> {
  return z
    .string()
    .max(MAX_TEXT_LENGTH)
    .refine((value) => !CONTROL_PATTERN.test(value), { message: `${what} must be a single line.` });
}

const tagKey = safeSegment("Tag key").refine((value) => !POLLUTING_KEYS.has(value), {
  message: "Tag key is not allowed.",
});
const tagsRecord = z.record(tagKey, z.string().max(MAX_TEXT_LENGTH));

const subscriptionId = safeSegment("The Azure subscription ID.").describe("The Azure subscription ID.");
const resourceGroupName = safeSegment("The resource group name.").describe("The name of the resource group.");
const connectionName = safeSegment("The connection name.").describe(
  "The name of the virtual network gateway connection."
);
const localGatewayName = safeSegment("The local network gateway name.").describe(
  "The name of the local network gateway."
);
const gatewayName = safeSegment("The gateway name.").describe("The name of the virtual network gateway.");

const groupScope = z.object({ subscriptionId, resourceGroupName }).strict();
const connectionScope = groupScope.extend({ virtualNetworkGatewayConnectionName: connectionName }).strict();
const localGatewayScope = groupScope.extend({ localNetworkGatewayName: localGatewayName }).strict();
const gatewayScope = groupScope.extend({ virtualNetworkGatewayName: gatewayName }).strict();

const tagsSchema = z
  .object({
    tags: tagsRecord.optional().describe("Resource tags."),
  })
  .strict()
  .describe("Tags object for patch operations.");

const ipsecPolicySchema = z
  .object({
    dhGroup: z.string().max(64).optional(),
    ikeEncryption: z.string().max(64).optional(),
    ikeIntegrity: z.string().max(64).optional(),
    ipsecEncryption: z.string().max(64).optional(),
    ipsecIntegrity: z.string().max(64).optional(),
    pfsGroup: z.string().max(64).optional(),
    saDataSizeKilobytes: z.number().int().nonnegative().optional(),
    saLifeTimeSeconds: z.number().int().nonnegative().optional(),
  })
  .strict();

const subResourceSchema = z
  .object({ id: safeText("Resource id.").optional() })
  .strict();

const connectionPropertiesSchema = z
  .object({
    authorizationKey: safeText("The authorization key.").optional(),
    connectionType: z.string().max(64).optional().describe("IPsec, Vnet2Vnet, ExpressRoute or VPNClient."),
    enableBgp: z.boolean().optional(),
    ipsecPolicies: z.array(ipsecPolicySchema).max(MAX_ARRAY_LENGTH).optional(),
    localNetworkGateway2: subResourceSchema.optional(),
    peer: subResourceSchema.optional(),
    routingWeight: z.number().int().nonnegative().optional(),
    sharedKey: safeText("The shared key.").optional(),
    usePolicyBasedTrafficSelectors: z.boolean().optional(),
    virtualNetworkGateway1: subResourceSchema.optional(),
    virtualNetworkGateway2: subResourceSchema.optional(),
  })
  .strict();

const connectionBodySchema = z
  .object({
    id: safeText("Resource id.").optional().describe("Resource ID."),
    location: z.string().max(64).optional().describe("Resource location."),
    tags: tagsRecord.optional().describe("Resource tags."),
    etag: z.string().max(128).optional(),
    properties: connectionPropertiesSchema.optional(),
  })
  .strict()
  .describe("A virtual network gateway connection.");

const bgpSettingsSchema = z
  .object({
    asn: z.number().int().nonnegative().optional(),
    bgpPeeringAddress: z.string().max(64).optional(),
    peerWeight: z.number().int().optional(),
  })
  .strict();

const localNetworkGatewayBodySchema = z
  .object({
    id: safeText("Resource id.").optional(),
    location: z.string().max(64).optional(),
    tags: tagsRecord.optional(),
    etag: z.string().max(128).optional(),
    properties: z
      .object({
        bgpSettings: bgpSettingsSchema.optional(),
        gatewayIpAddress: z.string().max(64).optional().describe("IP address of local network gateway."),
        localNetworkAddressSpace: z
          .object({ addressPrefixes: z.array(z.string().max(64)).max(MAX_ARRAY_LENGTH).optional() })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("A local network gateway.");

const gatewaySkuSchema = z
  .object({
    name: z.string().max(64).optional(),
    tier: z.string().max(64).optional(),
    capacity: z.number().int().nonnegative().optional(),
  })
  .strict();

const gatewayBodySchema = z
  .object({
    id: safeText("Resource id.").optional(),
    location: z.string().max(64).optional(),
    tags: tagsRecord.optional(),
    etag: z.string().max(128).optional(),
    properties: z
      .object({
        activeActive: z.boolean().optional(),
        enableBgp: z.boolean().optional(),
        gatewayType: z.string().max(64).optional().describe("Vpn or ExpressRoute."),
        vpnType: z.string().max(64).optional().describe("PolicyBased or RouteBased."),
        bgpSettings: bgpSettingsSchema.optional(),
        sku: gatewaySkuSchema.optional(),
        ipConfigurations: z.array(subResourceSchema).max(MAX_ARRAY_LENGTH).optional(),
        gatewayDefaultSite: subResourceSchema.optional(),
        vpnClientConfiguration: z
          .object({
            radiusServerAddress: z.string().max(256).optional(),
            radiusServerSecret: safeText("The RADIUS secret.").optional(),
            vpnClientProtocols: z.array(z.string().max(64)).max(MAX_ARRAY_LENGTH).optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("A virtual network gateway.");

const sharedKeySchema = z
  .object({
    value: z.string().min(1).max(MAX_TEXT_LENGTH).describe("The virtual network connection shared key value."),
  })
  .strict();

const resetSharedKeySchema = z
  .object({ keyLength: z.number().int().min(1).max(128).describe("Reset shared key length (1-128).") })
  .strict();

const vpnDeviceScriptSchema = z
  .object({
    deviceFamily: z.string().max(128).optional().describe("The device family for the vpn device."),
    firmwareVersion: z.string().max(128).optional().describe("The firmware version for the vpn device."),
    vendor: z.string().max(128).optional().describe("The vendor for the vpn device."),
  })
  .strict();

const vpnClientParametersSchema = z
  .object({
    authenticationMethod: z.string().max(64).optional().describe("EAPTLS or EAPMSCHAPv2."),
    clientRootCertificates: z.array(z.string().max(MAX_TEXT_LENGTH)).max(MAX_ARRAY_LENGTH).optional(),
    processorArchitecture: z.string().max(64).optional().describe("Amd64 or X86."),
    radiusServerAuthCertificate: safeText("The RADIUS auth certificate.").optional(),
  })
  .strict();

const vpnClientIpsecSchema = z
  .object({
    dhGroup: z.string().max(64).optional(),
    ikeEncryption: z.string().max(64).optional(),
    ikeIntegrity: z.string().max(64).optional(),
    ipsecEncryption: z.string().max(64).optional(),
    ipsecIntegrity: z.string().max(64).optional(),
    pfsGroup: z.string().max(64).optional(),
    saDataSizeKilobytes: z.number().int().nonnegative().optional(),
    saLifeTimeSeconds: z.number().int().nonnegative().optional(),
  })
  .strict();

const updateConnectionTagsSchema = connectionScope.extend({ body: tagsSchema }).strict();
const createConnectionSchema = connectionScope.extend({ body: connectionBodySchema }).strict();
const setSharedKeySchema = connectionScope.extend({ body: sharedKeySchema }).strict();
const resetSharedKeyInputSchema = connectionScope.extend({ body: resetSharedKeySchema }).strict();
const vpnDeviceScriptInputSchema = connectionScope.extend({ body: vpnDeviceScriptSchema }).strict();
const updateLocalGatewayTagsSchema = localGatewayScope.extend({ body: tagsSchema }).strict();
const createLocalGatewaySchema = localGatewayScope.extend({ body: localNetworkGatewayBodySchema }).strict();
const updateGatewayTagsSchema = gatewayScope.extend({ body: tagsSchema }).strict();
const createGatewaySchema = gatewayScope.extend({ body: gatewayBodySchema }).strict();
const generateVpnClientPackageSchema = gatewayScope.extend({ body: vpnClientParametersSchema }).strict();
const generateVpnProfileSchema = gatewayScope.extend({ body: vpnClientParametersSchema }).strict();
const setVpnClientIpsecSchema = gatewayScope.extend({ body: vpnClientIpsecSchema }).strict();

const advertisedRoutesSchema = gatewayScope
  .extend({ peer: safeSegment("The peer address.").describe("The IP address of the peer.") })
  .strict();
const bgpPeerStatusSchema = gatewayScope
  .extend({ peer: safeSegment("The peer address.").optional().describe("The IP address of the peer to query.") })
  .strict();
const resetGatewaySchema = gatewayScope
  .extend({
    gatewayVip: safeSegment("The gateway VIP.").optional().describe("The virtual network gateway VIP address."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/** Redact credentials and cap length so error results never leak a token. */
function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const redacted = String(redactSecrets(raw)).replace(SECRET_SHAPE, "Bearer [REDACTED]");
  const message =
    redacted.length > MAX_TEXT_LENGTH ? redacted.slice(0, MAX_TEXT_LENGTH) : redacted;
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
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function tagsOf(body: { tags?: Readonly<Record<string, string>> }): TagsObject {
  return body.tags === undefined ? {} : { tags: body.tags };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: VirtualNetworkGatewayClient): readonly McpTool[] {
  return [
    {
      name: "connections_list",
      description: "Retrieves all the virtual network gateway connections created in a resource group.",
      method: "GET",
      path: CONNECTIONS,
      operationId: "VirtualNetworkGatewayConnections_List",
      inputSchema: groupScope,
      handler: (input) =>
        run(groupScope, input, async (p): Promise<VirtualNetworkGatewayConnectionListResult> =>
          client.listConnections(p.subscriptionId, p.resourceGroupName)
        ),
    },
    {
      name: "connections_delete",
      description: "Deletes the specified virtual network gateway connection.",
      method: "DELETE",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_Delete",
      inputSchema: connectionScope,
      handler: (input) =>
        run(connectionScope, input, async (p): Promise<OperationOutcome> =>
          client.deleteConnection(p.subscriptionId, p.resourceGroupName, p.virtualNetworkGatewayConnectionName)
        ),
    },
    {
      name: "connections_get",
      description: "Gets the specified virtual network gateway connection by resource group.",
      method: "GET",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_Get",
      inputSchema: connectionScope,
      handler: (input) =>
        run(connectionScope, input, async (p): Promise<VirtualNetworkGatewayConnection> =>
          client.getConnection(p.subscriptionId, p.resourceGroupName, p.virtualNetworkGatewayConnectionName)
        ),
    },
    {
      name: "connections_update_tags",
      description: "Updates the tags of a virtual network gateway connection.",
      method: "PATCH",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_UpdateTags",
      inputSchema: updateConnectionTagsSchema,
      handler: (input) =>
        run(updateConnectionTagsSchema, input, async (p): Promise<VirtualNetworkGatewayConnection> =>
          client.updateConnectionTags(
            p.subscriptionId,
            p.resourceGroupName,
            p.virtualNetworkGatewayConnectionName,
            tagsOf(p.body)
          )
        ),
    },
    {
      name: "connections_create_or_update",
      description: "Creates or updates a virtual network gateway connection in a resource group.",
      method: "PUT",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate",
      inputSchema: createConnectionSchema,
      handler: (input) =>
        run(createConnectionSchema, input, async (p): Promise<VirtualNetworkGatewayConnection> =>
          client.createOrUpdateConnection(
            p.subscriptionId,
            p.resourceGroupName,
            p.virtualNetworkGatewayConnectionName,
            p.body
          )
        ),
    },
    {
      name: "connections_get_shared_key",
      description: "Retrieves the shared key of a virtual network gateway connection.",
      method: "GET",
      path: `${CONNECTION}/sharedkey`,
      operationId: "VirtualNetworkGatewayConnections_GetSharedKey",
      inputSchema: connectionScope,
      handler: (input) =>
        run(connectionScope, input, async (p): Promise<ConnectionSharedKey> =>
          client.getSharedKey(p.subscriptionId, p.resourceGroupName, p.virtualNetworkGatewayConnectionName)
        ),
    },
    {
      name: "connections_set_shared_key",
      description: "Sets the shared key of a virtual network gateway connection.",
      method: "PUT",
      path: `${CONNECTION}/sharedkey`,
      operationId: "VirtualNetworkGatewayConnections_SetSharedKey",
      inputSchema: setSharedKeySchema,
      handler: (input) =>
        run(setSharedKeySchema, input, async (p): Promise<ConnectionSharedKey> =>
          client.setSharedKey(
            p.subscriptionId,
            p.resourceGroupName,
            p.virtualNetworkGatewayConnectionName,
            p.body
          )
        ),
    },
    {
      name: "connections_reset_shared_key",
      description: "Resets the shared key of a virtual network gateway connection.",
      method: "POST",
      path: `${CONNECTION}/sharedkey/reset`,
      operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
      inputSchema: resetSharedKeyInputSchema,
      handler: (input) =>
        run(resetSharedKeyInputSchema, input, async (p): Promise<OperationOutcome<ConnectionResetSharedKey>> =>
          client.resetSharedKey(
            p.subscriptionId,
            p.resourceGroupName,
            p.virtualNetworkGatewayConnectionName,
            p.body
          )
        ),
    },
    {
      name: "connections_vpn_device_configuration_script",
      description: "Gets an XML representation of the VPN device configuration script.",
      method: "POST",
      path: `${CONNECTION}/vpndeviceconfigurationscript`,
      operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript",
      inputSchema: vpnDeviceScriptInputSchema,
      handler: (input) =>
        run(vpnDeviceScriptInputSchema, input, async (p): Promise<string> =>
          client.vpnDeviceConfigurationScript(
            p.subscriptionId,
            p.resourceGroupName,
            p.virtualNetworkGatewayConnectionName,
            p.body as VpnDeviceScriptParameters
          )
        ),
    },
    {
      name: "local_network_gateways_list",
      description: "Gets all the local network gateways in a resource group.",
      method: "GET",
      path: LOCAL_GATEWAYS,
      operationId: "LocalNetworkGateways_List",
      inputSchema: groupScope,
      handler: (input) =>
        run(groupScope, input, async (p): Promise<LocalNetworkGatewayListResult> =>
          client.listLocalNetworkGateways(p.subscriptionId, p.resourceGroupName)
        ),
    },
    {
      name: "local_network_gateways_delete",
      description: "Deletes the specified local network gateway.",
      method: "DELETE",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_Delete",
      inputSchema: localGatewayScope,
      handler: (input) =>
        run(localGatewayScope, input, async (p): Promise<OperationOutcome> =>
          client.deleteLocalNetworkGateway(p.subscriptionId, p.resourceGroupName, p.localNetworkGatewayName)
        ),
    },
    {
      name: "local_network_gateways_get",
      description: "Gets the specified local network gateway in a resource group.",
      method: "GET",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_Get",
      inputSchema: localGatewayScope,
      handler: (input) =>
        run(localGatewayScope, input, async (p): Promise<LocalNetworkGateway> =>
          client.getLocalNetworkGateway(p.subscriptionId, p.resourceGroupName, p.localNetworkGatewayName)
        ),
    },
    {
      name: "local_network_gateways_update_tags",
      description: "Updates the tags of a local network gateway.",
      method: "PATCH",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_UpdateTags",
      inputSchema: updateLocalGatewayTagsSchema,
      handler: (input) =>
        run(updateLocalGatewayTagsSchema, input, async (p): Promise<LocalNetworkGateway> =>
          client.updateLocalNetworkGatewayTags(
            p.subscriptionId,
            p.resourceGroupName,
            p.localNetworkGatewayName,
            tagsOf(p.body)
          )
        ),
    },
    {
      name: "local_network_gateways_create_or_update",
      description: "Creates or updates a local network gateway in a resource group.",
      method: "PUT",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_CreateOrUpdate",
      inputSchema: createLocalGatewaySchema,
      handler: (input) =>
        run(createLocalGatewaySchema, input, async (p): Promise<LocalNetworkGateway> =>
          client.createOrUpdateLocalNetworkGateway(
            p.subscriptionId,
            p.resourceGroupName,
            p.localNetworkGatewayName,
            p.body as LocalNetworkGateway
          )
        ),
    },
    {
      name: "virtual_network_gateways_list",
      description: "Gets all virtual network gateways by resource group.",
      method: "GET",
      path: GATEWAYS,
      operationId: "VirtualNetworkGateways_List",
      inputSchema: groupScope,
      handler: (input) =>
        run(groupScope, input, async (p): Promise<VirtualNetworkGatewayListResult> =>
          client.listGateways(p.subscriptionId, p.resourceGroupName)
        ),
    },
    {
      name: "virtual_network_gateways_delete",
      description: "Deletes the specified virtual network gateway.",
      method: "DELETE",
      path: GATEWAY,
      operationId: "VirtualNetworkGateways_Delete",
      inputSchema: gatewayScope,
      handler: (input) =>
        run(gatewayScope, input, async (p): Promise<OperationOutcome> =>
          client.deleteGateway(p.subscriptionId, p.resourceGroupName, p.virtualNetworkGatewayName)
        ),
    },
    {
      name: "virtual_network_gateways_get",
      description: "Gets the specified virtual network gateway by resource group.",
      method: "GET",
      path: GATEWAY,
      operationId: "VirtualNetworkGateways_Get",
      inputSchema: gatewayScope,
      handler: (input) =>
        run(gatewayScope, input, async (p): Promise<VirtualNetworkGateway> =>
          client.getGateway(p.subscriptionId, p.resourceGroupName, p.virtualNetworkGatewayName)
        ),
    },
    {
      name: "virtual_network_gateways_update_tags",
      description: "Updates the tags of a virtual network gateway.",
      method: "PATCH",
      path: GATEWAY,
      operationId: "VirtualNetworkGateways_UpdateTags",
      inputSchema: updateGatewayTagsSchema,
      handler: (input) =>
        run(updateGatewayTagsSchema, input, async (p): Promise<VirtualNetworkGateway> =>
          client.updateGatewayTags(
            p.subscriptionId,
            p.resourceGroupName,
            p.virtualNetworkGatewayName,
            tagsOf(p.body)
          )
        ),
    },
    {
      name: "virtual_network_gateways_create_or_update",
      description: "Creates or updates a virtual network gateway in a resource group.",
      method: "PUT",
      path: GATEWAY,
      operationId: "VirtualNetworkGateways_CreateOrUpdate",
      inputSchema: createGatewaySchema,
      handler: (input) =>
        run(createGatewaySchema, input, async (p): Promise<VirtualNetworkGateway> =>
          client.createOrUpdateGateway(
            p.subscriptionId,
            p.resourceGroupName,
            p.virtualNetworkGatewayName,
            p.body as VirtualNetworkGateway
          )
        ),
    },
    {
      name: "virtual_network_gateways_list_connections",
      description: "Gets all the connections in a virtual network gateway.",
      method: "GET",
      path: `${GATEWAY}/connections`,
      operationId: "VirtualNetworkGateways_ListConnections",
      inputSchema: gatewayScope,
      handler: (input) =>
        run(gatewayScope, input, async (p): Promise<VirtualNetworkGatewayListConnectionsResult> =>
          client.listGatewayConnections(p.subscriptionId, p.resourceGroupName, p.virtualNetworkGatewayName)
        ),
    },
    {
      name: "virtual_network_gateways_generate_vpn_client_package",
      description: "Generates a VPN client package for a P2S client of the virtual network gateway.",
      method: "POST",
      path: `${GATEWAY}/generatevpnclientpackage`,
      operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
      inputSchema: generateVpnClientPackageSchema,
      handler: (input) =>
        run(generateVpnClientPackageSchema, input, async (p): Promise<OperationOutcome<string>> =>
          client.generateVpnClientPackage(
            p.subscriptionId,
            p.resourceGroupName,
            p.virtualNetworkGatewayName,
            p.body as VpnClientParameters
          )
        ),
    },
    {
      name: "virtual_network_gateways_generate_vpn_profile",
      description: "Generates a VPN profile for a P2S client of the virtual network gateway.",
      method: "POST",
      path: `${GATEWAY}/generatevpnprofile`,
      operationId: "VirtualNetworkGateways_GenerateVpnProfile",
      inputSchema: generateVpnProfileSchema,
      handler: (input) =>
        run(generateVpnProfileSchema, input, async (p): Promise<OperationOutcome<string>> =>
          client.generateVpnProfile(
            p.subscriptionId,
            p.resourceGroupName,
            p.virtualNetworkGatewayName,
            p.body as VpnClientParameters
          )
        ),
    },
    {
      name: "virtual_network_gateways_get_advertised_routes",
      description: "Retrieves the routes the virtual network gateway advertises to a peer.",
      method: "POST",
      path: `${GATEWAY}/getAdvertisedRoutes`,
      operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
      inputSchema: advertisedRoutesSchema,
      handler: (input) =>
        run(advertisedRoutesSchema, input, async (p): Promise<OperationOutcome<GatewayRouteListResult>> =>
          client.getAdvertisedRoutes(p.subscriptionId, p.resourceGroupName, p.virtualNetworkGatewayName, p.peer)
        ),
    },
    {
      name: "virtual_network_gateways_get_bgp_peer_status",
      description: "Retrieves the status of all BGP peers of the virtual network gateway.",
      method: "POST",
      path: `${GATEWAY}/getBgpPeerStatus`,
      operationId: "VirtualNetworkGateways_GetBgpPeerStatus",
      inputSchema: bgpPeerStatusSchema,
      handler: (input) =>
        run(bgpPeerStatusSchema, input, async (p): Promise<OperationOutcome<BgpPeerStatusListResult>> =>
          client.getBgpPeerStatus(p.subscriptionId, p.resourceGroupName, p.virtualNetworkGatewayName, p.peer)
        ),
    },
    {
      name: "virtual_network_gateways_get_learned_routes",
      description: "Retrieves the routes the virtual network gateway has learned, including BGP routes.",
      method: "POST",
      path: `${GATEWAY}/getLearnedRoutes`,
      operationId: "VirtualNetworkGateways_GetLearnedRoutes",
      inputSchema: gatewayScope,
      handler: (input) =>
        run(gatewayScope, input, async (p): Promise<OperationOutcome<GatewayRouteListResult>> =>
          client.getLearnedRoutes(p.subscriptionId, p.resourceGroupName, p.virtualNetworkGatewayName)
        ),
    },
    {
      name: "virtual_network_gateways_get_vpnclient_ipsec_parameters",
      description: "Retrieves the vpnclient IPsec policy for a P2S client of the virtual network gateway.",
      method: "POST",
      path: `${GATEWAY}/getvpnclientipsecparameters`,
      operationId: "VirtualNetworkGateways_GetVpnclientIpsecParameters",
      inputSchema: gatewayScope,
      handler: (input) =>
        run(gatewayScope, input, async (p): Promise<VpnClientIPsecParameters> =>
          client.getVpnclientIpsecParameters(
            p.subscriptionId,
            p.resourceGroupName,
            p.virtualNetworkGatewayName
          )
        ),
    },
    {
      name: "virtual_network_gateways_get_vpn_profile_package_url",
      description: "Gets a pre-generated VPN profile for a P2S client of the virtual network gateway.",
      method: "POST",
      path: `${GATEWAY}/getvpnprofilepackageurl`,
      operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl",
      inputSchema: gatewayScope,
      handler: (input) =>
        run(gatewayScope, input, async (p): Promise<OperationOutcome<string>> =>
          client.getVpnProfilePackageUrl(p.subscriptionId, p.resourceGroupName, p.virtualNetworkGatewayName)
        ),
    },
    {
      name: "virtual_network_gateways_reset",
      description: "Resets the primary of the virtual network gateway in the specified resource group.",
      method: "POST",
      path: `${GATEWAY}/reset`,
      operationId: "VirtualNetworkGateways_Reset",
      inputSchema: resetGatewaySchema,
      handler: (input) =>
        run(resetGatewaySchema, input, async (p): Promise<OperationOutcome<VirtualNetworkGateway>> =>
          client.resetGateway(
            p.subscriptionId,
            p.resourceGroupName,
            p.virtualNetworkGatewayName,
            p.gatewayVip
          )
        ),
    },
    {
      name: "virtual_network_gateways_set_vpnclient_ipsec_parameters",
      description: "Sets the vpnclient IPsec policy for a P2S client of the virtual network gateway.",
      method: "POST",
      path: `${GATEWAY}/setvpnclientipsecparameters`,
      operationId: "VirtualNetworkGateways_SetVpnclientIpsecParameters",
      inputSchema: setVpnClientIpsecSchema,
      handler: (input) =>
        run(setVpnClientIpsecSchema, input, async (p): Promise<OperationOutcome<VpnClientIPsecParameters>> =>
          client.setVpnclientIpsecParameters(
            p.subscriptionId,
            p.resourceGroupName,
            p.virtualNetworkGatewayName,
            p.body
          )
        ),
    },
    {
      name: "virtual_network_gateways_supported_vpn_devices",
      description: "Gets an XML representation of the supported VPN devices.",
      method: "POST",
      path: `${GATEWAY}/supportedvpndevices`,
      operationId: "VirtualNetworkGateways_SupportedVpnDevices",
      inputSchema: gatewayScope,
      handler: (input) =>
        run(gatewayScope, input, async (p): Promise<string> =>
          client.supportedVpnDevices(p.subscriptionId, p.resourceGroupName, p.virtualNetworkGatewayName)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: VirtualNetworkGatewayClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new VirtualNetworkGatewayClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new VirtualNetworkGatewayClient());
