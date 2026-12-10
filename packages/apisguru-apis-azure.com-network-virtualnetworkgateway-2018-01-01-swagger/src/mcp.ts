import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type ResourceGroupParams,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";

function op(operationId: string): EndpointSpec {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found;
}

const subscriptionId = z.string().min(1).describe("Azure subscription identifier");
const resourceGroupName = z.string().min(1).describe("Resource group name");
const apiVersion = z.string().min(1).optional().describe("Client API version, defaults to 2018-01-01");

const resourceGroupSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();

const connectionSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    virtualNetworkGatewayConnectionName: z.string().min(1).describe("Virtual network gateway connection name"),
    apiVersion,
  })
  .strict();

const localGatewaySchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    localNetworkGatewayName: z.string().min(1).describe("Local network gateway name"),
    apiVersion,
  })
  .strict();

const gatewaySchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    virtualNetworkGatewayName: z.string().min(1).describe("Virtual network gateway name"),
    apiVersion,
  })
  .strict();

const subResource = z.object({ id: z.string().optional().describe("Resource ID") }).strict();

const resourceEnvelope = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    etag: z.string().optional(),
    tags: z.record(z.string()).optional(),
  })
  .strict();

const tagsObjectSchema = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags") })
  .strict();

const gatewayReference = z
  .object({
    id: z.string().describe("VirtualNetworkGateway or LocalNetworkGateway resource ID"),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .strict();

const bgpSettingsSchema = z
  .object({
    asn: z.number().int().optional(),
    bgpPeeringAddress: z.string().optional(),
    peerWeight: z.number().int().optional(),
  })
  .strict();

const ipsecPolicySchema = z
  .object({
    saLifeTimeSeconds: z.number().int(),
    saDataSizeKilobytes: z.number().int(),
    ipsecEncryption: z.string(),
    ipsecIntegrity: z.string(),
    ikeEncryption: z.string(),
    ikeIntegrity: z.string(),
    dhGroup: z.string(),
    pfsGroup: z.string(),
  })
  .strict();

const tunnelHealthSchema = z
  .object({
    tunnel: z.string().optional(),
    connectionStatus: z.enum(["Unknown", "Connecting", "Connected", "NotConnected"]).optional(),
    ingressBytesTransferred: z.number().optional(),
    egressBytesTransferred: z.number().optional(),
    lastConnectionEstablishedUtcTime: z.string().optional(),
  })
  .strict();

const connectionBodySchema = resourceEnvelope.extend({
  properties: z
    .object({
      authorizationKey: z.string().optional(),
      virtualNetworkGateway1: gatewayReference,
      virtualNetworkGateway2: gatewayReference.optional(),
      localNetworkGateway2: gatewayReference.optional(),
      connectionType: z.enum(["IPsec", "Vnet2Vnet", "ExpressRoute", "VPNClient"]),
      connectionStatus: z.enum(["Unknown", "Connecting", "Connected", "NotConnected"]).optional(),
      routingWeight: z.number().int().optional(),
      sharedKey: z.string().optional(),
      peer: subResource.optional(),
      enableBgp: z.boolean().optional(),
      usePolicyBasedTrafficSelectors: z.boolean().optional(),
      ipsecPolicies: z.array(ipsecPolicySchema).optional(),
      tunnelConnectionStatus: z.array(tunnelHealthSchema).optional(),
      ingressBytesTransferred: z.number().optional(),
      egressBytesTransferred: z.number().optional(),
      resourceGuid: z.string().optional(),
      provisioningState: z.string().optional(),
    })
    .strict(),
});

const gatewayBodySchema = resourceEnvelope.extend({
  properties: z
    .object({
      ipConfigurations: z
        .array(
          z
            .object({
              id: z.string().optional(),
              name: z.string().optional(),
              etag: z.string().optional(),
              properties: z
                .object({
                  privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
                  provisioningState: z.string().optional(),
                  publicIPAddress: subResource.optional(),
                  subnet: subResource.optional(),
                })
                .strict()
                .optional(),
            })
            .strict()
        )
        .optional(),
      gatewayType: z.enum(["Vpn", "ExpressRoute"]).optional(),
      vpnType: z.enum(["PolicyBased", "RouteBased"]).optional(),
      enableBgp: z.boolean().optional(),
      activeActive: z.boolean().optional(),
      gatewayDefaultSite: subResource.optional(),
      sku: z
        .object({
          name: z
            .enum(["Basic", "HighPerformance", "Standard", "UltraPerformance", "VpnGw1", "VpnGw2", "VpnGw3"])
            .optional(),
          tier: z
            .enum(["Basic", "HighPerformance", "Standard", "UltraPerformance", "VpnGw1", "VpnGw2", "VpnGw3"])
            .optional(),
          capacity: z.number().int().optional(),
        })
        .strict()
        .optional(),
      vpnClientConfiguration: z
        .object({
          radiusServerAddress: z.string().optional(),
          radiusServerSecret: z.string().optional(),
          vpnClientAddressPool: z
            .object({ addressPrefixes: z.array(z.string()).optional() })
            .strict()
            .optional(),
          vpnClientProtocols: z.array(z.enum(["IkeV2", "SSTP"])).optional(),
          vpnClientRevokedCertificates: z.array(subResource).optional(),
          vpnClientRootCertificates: z.array(subResource).optional(),
        })
        .strict()
        .optional(),
      bgpSettings: bgpSettingsSchema.optional(),
      resourceGuid: z.string().optional(),
      provisioningState: z.string().optional(),
    })
    .strict(),
});

const localGatewayBodySchema = resourceEnvelope.extend({
  properties: z
    .object({
      localNetworkAddressSpace: z
        .object({ addressPrefixes: z.array(z.string()).optional() })
        .strict()
        .optional(),
      gatewayIpAddress: z.string().optional(),
      bgpSettings: bgpSettingsSchema.optional(),
      resourceGuid: z.string().optional(),
      provisioningState: z.string().optional(),
    })
    .strict(),
});

const sharedKeyBodySchema = z.object({ value: z.string().describe("IPSec shared key") }).strict();

const resetSharedKeyBodySchema = z
  .object({ keyLength: z.number().int().min(1).max(128).describe("New shared key length, 1 to 128") })
  .strict();

const vpnClientParametersSchema = z
  .object({
    processorArchitecture: z.enum(["Amd64", "X86"]).optional(),
    authenticationMethod: z.enum(["EAPTLS", "EAPMSCHAPv2"]).optional(),
    radiusServerAuthCertificate: z.string().optional(),
    clientRootCertificates: z.array(z.string()).optional(),
  })
  .strict();

const vpnDeviceScriptSchema = z
  .object({
    vendor: z.string().optional(),
    deviceFamily: z.string().optional(),
    firmwareVersion: z.string().optional(),
  })
  .strict();

const peerRequiredSchema = gatewaySchema.extend({ peer: z.string().min(1).describe("IP address of the peer") });
const peerOptionalSchema = gatewaySchema.extend({ peer: z.string().min(1).optional() });
const gatewayVipSchema = gatewaySchema.extend({ gatewayVip: z.string().min(1).optional() });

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

async function run<Out>(
  schema: z.ZodType<Out>,
  input: unknown,
  execute: (parsed: Out) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function scope(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}): ResourceGroupParams {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    apiVersion: parsed.apiVersion,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "virtual_network_gateway_connections_list",
      description: "List every virtual network gateway connection in a resource group.",
      ...op("VirtualNetworkGatewayConnections_List"),
      inputSchema: resourceGroupSchema,
      handler: (input) => run(resourceGroupSchema, input, (p) => client.connectionsList(scope(p))),
    },
    {
      name: "virtual_network_gateway_connections_delete",
      description: "Delete a virtual network gateway connection.",
      ...op("VirtualNetworkGatewayConnections_Delete"),
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, (p) =>
          client.connectionsDelete({
            ...scope(p),
            virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName,
          })
        ),
    },
    {
      name: "virtual_network_gateway_connections_get",
      description: "Get a virtual network gateway connection by name.",
      ...op("VirtualNetworkGatewayConnections_Get"),
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, (p) =>
          client.connectionsGet({
            ...scope(p),
            virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName,
          })
        ),
    },
    {
      name: "virtual_network_gateway_connections_update_tags",
      description: "Update the tags of a virtual network gateway connection.",
      ...op("VirtualNetworkGatewayConnections_UpdateTags"),
      inputSchema: connectionSchema.extend({ body: tagsObjectSchema }),
      handler: (input) =>
        run(connectionSchema.extend({ body: tagsObjectSchema }), input, (p) =>
          client.connectionsUpdateTags(
            { ...scope(p), virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName },
            p.body
          )
        ),
    },
    {
      name: "virtual_network_gateway_connections_create_or_update",
      description: "Create or update a virtual network gateway connection.",
      ...op("VirtualNetworkGatewayConnections_CreateOrUpdate"),
      inputSchema: connectionSchema.extend({ body: connectionBodySchema }),
      handler: (input) =>
        run(connectionSchema.extend({ body: connectionBodySchema }), input, (p) =>
          client.connectionsCreateOrUpdate(
            { ...scope(p), virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName },
            p.body
          )
        ),
    },
    {
      name: "virtual_network_gateway_connections_get_shared_key",
      description: "Get the shared key of a virtual network gateway connection.",
      ...op("VirtualNetworkGatewayConnections_GetSharedKey"),
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, (p) =>
          client.connectionsGetSharedKey({
            ...scope(p),
            virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName,
          })
        ),
    },
    {
      name: "virtual_network_gateway_connections_set_shared_key",
      description: "Set the shared key of a virtual network gateway connection.",
      ...op("VirtualNetworkGatewayConnections_SetSharedKey"),
      inputSchema: connectionSchema.extend({ body: sharedKeyBodySchema }),
      handler: (input) =>
        run(connectionSchema.extend({ body: sharedKeyBodySchema }), input, (p) =>
          client.connectionsSetSharedKey(
            { ...scope(p), virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName },
            p.body
          )
        ),
    },
    {
      name: "virtual_network_gateway_connections_reset_shared_key",
      description: "Reset the shared key of a virtual network gateway connection.",
      ...op("VirtualNetworkGatewayConnections_ResetSharedKey"),
      inputSchema: connectionSchema.extend({ body: resetSharedKeyBodySchema }),
      handler: (input) =>
        run(connectionSchema.extend({ body: resetSharedKeyBodySchema }), input, (p) =>
          client.connectionsResetSharedKey(
            { ...scope(p), virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName },
            p.body
          )
        ),
    },
    {
      name: "virtual_network_gateways_vpn_device_configuration_script",
      description: "Get the XML VPN device configuration script for a connection.",
      ...op("VirtualNetworkGateways_VpnDeviceConfigurationScript"),
      inputSchema: connectionSchema.extend({ body: vpnDeviceScriptSchema }),
      handler: (input) =>
        run(connectionSchema.extend({ body: vpnDeviceScriptSchema }), input, (p) =>
          client.gatewaysVpnDeviceConfigurationScript(
            { ...scope(p), virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName },
            p.body
          )
        ),
    },
    {
      name: "local_network_gateways_list",
      description: "List every local network gateway in a resource group.",
      ...op("LocalNetworkGateways_List"),
      inputSchema: resourceGroupSchema,
      handler: (input) => run(resourceGroupSchema, input, (p) => client.localNetworkGatewaysList(scope(p))),
    },
    {
      name: "local_network_gateways_delete",
      description: "Delete a local network gateway.",
      ...op("LocalNetworkGateways_Delete"),
      inputSchema: localGatewaySchema,
      handler: (input) =>
        run(localGatewaySchema, input, (p) =>
          client.localNetworkGatewaysDelete({ ...scope(p), localNetworkGatewayName: p.localNetworkGatewayName })
        ),
    },
    {
      name: "local_network_gateways_get",
      description: "Get a local network gateway by name.",
      ...op("LocalNetworkGateways_Get"),
      inputSchema: localGatewaySchema,
      handler: (input) =>
        run(localGatewaySchema, input, (p) =>
          client.localNetworkGatewaysGet({ ...scope(p), localNetworkGatewayName: p.localNetworkGatewayName })
        ),
    },
    {
      name: "local_network_gateways_update_tags",
      description: "Update the tags of a local network gateway.",
      ...op("LocalNetworkGateways_UpdateTags"),
      inputSchema: localGatewaySchema.extend({ body: tagsObjectSchema }),
      handler: (input) =>
        run(localGatewaySchema.extend({ body: tagsObjectSchema }), input, (p) =>
          client.localNetworkGatewaysUpdateTags(
            { ...scope(p), localNetworkGatewayName: p.localNetworkGatewayName },
            p.body
          )
        ),
    },
    {
      name: "local_network_gateways_create_or_update",
      description: "Create or update a local network gateway.",
      ...op("LocalNetworkGateways_CreateOrUpdate"),
      inputSchema: localGatewaySchema.extend({ body: localGatewayBodySchema }),
      handler: (input) =>
        run(localGatewaySchema.extend({ body: localGatewayBodySchema }), input, (p) =>
          client.localNetworkGatewaysCreateOrUpdate(
            { ...scope(p), localNetworkGatewayName: p.localNetworkGatewayName },
            p.body
          )
        ),
    },
    {
      name: "virtual_network_gateways_list",
      description: "List every virtual network gateway in a resource group.",
      ...op("VirtualNetworkGateways_List"),
      inputSchema: resourceGroupSchema,
      handler: (input) => run(resourceGroupSchema, input, (p) => client.virtualNetworkGatewaysList(scope(p))),
    },
    {
      name: "virtual_network_gateways_delete",
      description: "Delete a virtual network gateway.",
      ...op("VirtualNetworkGateways_Delete"),
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, (p) =>
          client.virtualNetworkGatewaysDelete({ ...scope(p), virtualNetworkGatewayName: p.virtualNetworkGatewayName })
        ),
    },
    {
      name: "virtual_network_gateways_get",
      description: "Get a virtual network gateway by name.",
      ...op("VirtualNetworkGateways_Get"),
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, (p) =>
          client.virtualNetworkGatewaysGet({ ...scope(p), virtualNetworkGatewayName: p.virtualNetworkGatewayName })
        ),
    },
    {
      name: "virtual_network_gateways_update_tags",
      description: "Update the tags of a virtual network gateway.",
      ...op("VirtualNetworkGateways_UpdateTags"),
      inputSchema: gatewaySchema.extend({ body: tagsObjectSchema }),
      handler: (input) =>
        run(gatewaySchema.extend({ body: tagsObjectSchema }), input, (p) =>
          client.virtualNetworkGatewaysUpdateTags(
            { ...scope(p), virtualNetworkGatewayName: p.virtualNetworkGatewayName },
            p.body
          )
        ),
    },
    {
      name: "virtual_network_gateways_create_or_update",
      description: "Create or update a virtual network gateway.",
      ...op("VirtualNetworkGateways_CreateOrUpdate"),
      inputSchema: gatewaySchema.extend({ body: gatewayBodySchema }),
      handler: (input) =>
        run(gatewaySchema.extend({ body: gatewayBodySchema }), input, (p) =>
          client.virtualNetworkGatewaysCreateOrUpdate(
            { ...scope(p), virtualNetworkGatewayName: p.virtualNetworkGatewayName },
            p.body
          )
        ),
    },
    {
      name: "virtual_network_gateways_list_connections",
      description: "List every connection of a virtual network gateway.",
      ...op("VirtualNetworkGateways_ListConnections"),
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, (p) =>
          client.virtualNetworkGatewaysListConnections({
            ...scope(p),
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          })
        ),
    },
    {
      name: "virtual_network_gateways_generatevpnclientpackage",
      description: "Generate the VPN client package for a virtual network gateway.",
      ...op("VirtualNetworkGateways_Generatevpnclientpackage"),
      inputSchema: gatewaySchema.extend({ body: vpnClientParametersSchema }),
      handler: (input) =>
        run(gatewaySchema.extend({ body: vpnClientParametersSchema }), input, (p) =>
          client.virtualNetworkGatewaysGeneratevpnclientpackage(
            { ...scope(p), virtualNetworkGatewayName: p.virtualNetworkGatewayName },
            p.body
          )
        ),
    },
    {
      name: "virtual_network_gateways_generate_vpn_profile",
      description: "Generate the VPN profile for a virtual network gateway.",
      ...op("VirtualNetworkGateways_GenerateVpnProfile"),
      inputSchema: gatewaySchema.extend({ body: vpnClientParametersSchema }),
      handler: (input) =>
        run(gatewaySchema.extend({ body: vpnClientParametersSchema }), input, (p) =>
          client.virtualNetworkGatewaysGenerateVpnProfile(
            { ...scope(p), virtualNetworkGatewayName: p.virtualNetworkGatewayName },
            p.body
          )
        ),
    },
    {
      name: "virtual_network_gateways_get_advertised_routes",
      description: "List the routes a virtual network gateway advertises to a peer.",
      ...op("VirtualNetworkGateways_GetAdvertisedRoutes"),
      inputSchema: peerRequiredSchema,
      handler: (input) =>
        run(peerRequiredSchema, input, (p) =>
          client.virtualNetworkGatewaysGetAdvertisedRoutes({
            ...scope(p),
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
            peer: p.peer,
          })
        ),
    },
    {
      name: "virtual_network_gateways_get_bgp_peer_status",
      description: "Retrieve the status of all BGP peers of a virtual network gateway.",
      ...op("VirtualNetworkGateways_GetBgpPeerStatus"),
      inputSchema: peerOptionalSchema,
      handler: (input) =>
        run(peerOptionalSchema, input, (p) =>
          client.virtualNetworkGatewaysGetBgpPeerStatus({
            ...scope(p),
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
            peer: p.peer,
          })
        ),
    },
    {
      name: "virtual_network_gateways_get_learned_routes",
      description: "List the routes a virtual network gateway learned, including BGP routes.",
      ...op("VirtualNetworkGateways_GetLearnedRoutes"),
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, (p) =>
          client.virtualNetworkGatewaysGetLearnedRoutes({
            ...scope(p),
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          })
        ),
    },
    {
      name: "virtual_network_gateways_get_vpn_profile_package_url",
      description: "Get the pre-generated VPN profile package URL of a virtual network gateway.",
      ...op("VirtualNetworkGateways_GetVpnProfilePackageUrl"),
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, (p) =>
          client.virtualNetworkGatewaysGetVpnProfilePackageUrl({
            ...scope(p),
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          })
        ),
    },
    {
      name: "virtual_network_gateways_reset",
      description: "Reset the primary instance of a virtual network gateway.",
      ...op("VirtualNetworkGateways_Reset"),
      inputSchema: gatewayVipSchema,
      handler: (input) =>
        run(gatewayVipSchema, input, (p) =>
          client.virtualNetworkGatewaysReset({
            ...scope(p),
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
            gatewayVip: p.gatewayVip,
          })
        ),
    },
    {
      name: "virtual_network_gateways_supported_vpn_devices",
      description: "Get the XML representation of the supported VPN devices.",
      ...op("VirtualNetworkGateways_SupportedVpnDevices"),
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, (p) =>
          client.virtualNetworkGatewaysSupportedVpnDevices({
            ...scope(p),
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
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
