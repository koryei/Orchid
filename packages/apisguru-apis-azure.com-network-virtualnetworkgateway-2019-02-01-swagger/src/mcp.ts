import { z } from "zod";
import {
  CONNECTION,
  CONNECTIONS,
  GATEWAY,
  GATEWAYS,
  LOCAL_GATEWAY,
  LOCAL_GATEWAYS,
} from "./paths";
import {
  ApiError,
  NetworkManagementClient,
  type BgpPeerStatusListResult,
  type ClientOptions,
  type ConnectionResetSharedKey,
  type ConnectionSharedKey,
  type GatewayRouteListResult,
  type LocalNetworkGateway,
  type LocalNetworkGatewayListResult,
  type TokenProvider,
  type VirtualNetworkGateway,
  type VirtualNetworkGatewayConnection,
  type VirtualNetworkGatewayConnectionListResult,
  type VirtualNetworkGatewayListConnectionsResult,
  type VirtualNetworkGatewayListResult,
  type VpnClientIPsecParameters,
} from "./client";
import { assertSafeStructure, redactSecrets, UnsafeInputError } from "./security";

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

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2019-02-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Upper bound on any path/query identifier accepted from a caller. */
const MAX_IDENTIFIER_LENGTH = 256;

/**
 * A single ARM resource identifier segment: bounded length, no control
 * characters, no dot segments and no pre-encoded separators.
 */
function identifierSchema(description: string) {
  return z
    .string()
    .min(1)
    .max(MAX_IDENTIFIER_LENGTH)
    .refine((value) => !/[\u0000-\u001F\u007F]/.test(value), "must not contain control characters")
    .refine((value) => !/(^|[/\\])\.\.?([/\\]|$)/.test(value), "must not contain dot segments")
    .refine((value) => !/%2e|%2f|%5c/i.test(value), "must not contain encoded separators")
    .describe(description);
}

const subscriptionIdSchema = identifierSchema(
  "The subscription credentials which uniquely identify the Microsoft Azure subscription"
);

const resourceGroupNameSchema = identifierSchema("The name of the resource group");

const apiVersionSchema = identifierSchema("Client API version, defaults to 2019-02-01").optional();

const connectionNameSchema = identifierSchema("The name of the virtual network gateway connection");

const gatewayNameSchema = identifierSchema("The name of the virtual network gateway");

const localGatewayNameSchema = identifierSchema("The name of the local network gateway");

const tagsSchema = z
  .record(z.string().max(MAX_IDENTIFIER_LENGTH))
  .optional()
  .describe("Resource tags");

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

const vpnClientIpsecParametersSchema = z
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
    vendor: z.string().optional(),
    deviceFamily: z.string().optional(),
    firmwareVersion: z.string().optional(),
  })
  .strict();

const bgpSettingsSchema = z
  .object({
    asn: z.number().int().optional(),
    bgpPeeringAddress: z.string().optional(),
    peerWeight: z.number().int().optional(),
  })
  .strict();

const addressSpaceSchema = z.object({ addressPrefixes: z.array(z.string()).optional() }).strict();

const connectionBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    tags: tagsSchema,
    etag: z.string().optional(),
    properties: z
      .object({
        authorizationKey: z.string().optional(),
        connectionType: z.string().optional(),
        connectionProtocol: z.string().optional(),
        routingWeight: z.number().int().optional(),
        sharedKey: z.string().optional(),
        enableBgp: z.boolean().optional(),
        usePolicyBasedTrafficSelectors: z.boolean().optional(),
        ipsecPolicies: z.array(ipsecPolicySchema).optional(),
        expressRouteGatewayBypass: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const localGatewayBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    tags: tagsSchema,
    etag: z.string().optional(),
    properties: z
      .object({
        gatewayIpAddress: z.string().optional(),
        localNetworkAddressSpace: addressSpaceSchema.optional(),
        bgpSettings: bgpSettingsSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const gatewayBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    tags: tagsSchema,
    etag: z.string().optional(),
    properties: z
      .object({
        gatewayType: z.string().optional(),
        vpnType: z.string().optional(),
        enableBgp: z.boolean().optional(),
        activeActive: z.boolean().optional(),
        sku: z
          .object({
            name: z.string().optional(),
            tier: z.string().optional(),
            capacity: z.number().int().optional(),
          })
          .strict()
          .optional(),
        bgpSettings: bgpSettingsSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const subscriptionFields = {
  subscriptionId: subscriptionIdSchema,
  apiVersion: apiVersionSchema,
};

const groupFields = {
  ...subscriptionFields,
  resourceGroupName: resourceGroupNameSchema,
};

const connectionFields = {
  ...groupFields,
  virtualNetworkGatewayConnectionName: connectionNameSchema,
};

const gatewayFields = {
  ...groupFields,
  virtualNetworkGatewayName: gatewayNameSchema,
};

const localGatewayFields = {
  ...groupFields,
  localNetworkGatewayName: localGatewayNameSchema,
};

const connectionSchema = z.object(connectionFields).strict();
const gatewaySchema = z.object(gatewayFields).strict();
const localGatewaySchema = z.object(localGatewayFields).strict();
const groupSchema = z.object(groupFields).strict();

const connectionTagsSchema = z
  .object({ ...connectionFields, body: z.object({ tags: tagsSchema }).strict() })
  .strict();
const connectionCreateSchema = z.object({ ...connectionFields, body: connectionBodySchema }).strict();
const connectionSharedKeySchema = z
  .object({ ...connectionFields, body: z.object({ value: z.string(), id: z.string().optional() }).strict() })
  .strict();
const connectionResetKeySchema = z
  .object({ ...connectionFields, body: z.object({ keyLength: z.number().int().min(1).max(128) }).strict() })
  .strict();
const deviceScriptSchema = z.object({ ...connectionFields, body: vpnDeviceScriptParametersSchema }).strict();

const localGatewayTagsSchema = z
  .object({ ...localGatewayFields, body: z.object({ tags: tagsSchema }).strict() })
  .strict();
const localGatewayCreateSchema = z.object({ ...localGatewayFields, body: localGatewayBodySchema }).strict();

const gatewayTagsSchema = z.object({ ...gatewayFields, body: z.object({ tags: tagsSchema }).strict() }).strict();
const gatewayCreateSchema = z.object({ ...gatewayFields, body: gatewayBodySchema }).strict();
const gatewayClientPackageSchema = z.object({ ...gatewayFields, body: vpnClientParametersSchema }).strict();
const gatewayIpsecSetSchema = z.object({ ...gatewayFields, body: vpnClientIpsecParametersSchema }).strict();
const gatewayAdvertisedRoutesSchema = z
  .object({ ...gatewayFields, peer: identifierSchema("The IP address of the peer") })
  .strict();
const gatewayBgpPeerSchema = z
  .object({ ...gatewayFields, peer: identifierSchema("The IP address of the peer").optional() })
  .strict();
const gatewayResetSchema = z
  .object({
    ...gatewayFields,
    gatewayVip: identifierSchema(
      "Virtual network gateway vip address supplied to the begin reset of an active-active gateway"
    ).optional(),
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

function zodErrorResult(error: z.ZodError): McpToolResult {
  const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
  return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redactSecrets(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

interface ToolMeta {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

function makeTool<Schema extends z.ZodTypeAny, Out>(
  client: NetworkManagementClient,
  meta: ToolMeta,
  schema: Schema,
  execute: (client: NetworkManagementClient, parsed: z.infer<Schema>) => Promise<Out>
): McpTool<Schema> {
  return {
    ...meta,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      try {
        assertSafeStructure(input);
      } catch (error) {
        if (error instanceof UnsafeInputError) {
          return { content: [{ type: "text", text: `Invalid input: ${error.message}` }], isError: true };
        }
        throw error;
      }
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return zodErrorResult(parsed.error);
      }
      try {
        return textResult(await execute(client, parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NetworkManagementClient): readonly McpTool[] {
  return [
    makeTool(
      client,
      {
        name: "virtual_network_gateway_connections_list",
        description: `Retrieves all virtual network gateway connections in a resource group (GET ${CONNECTIONS}).`,
        method: "GET",
        path: CONNECTIONS,
        operationId: "VirtualNetworkGatewayConnections_List",
      },
      groupSchema,
      (c, p): Promise<VirtualNetworkGatewayConnectionListResult> => c.listConnections(p)
    ),
    makeTool(
      client,
      {
        name: "virtual_network_gateway_connections_delete",
        description: `Deletes the specified virtual network gateway connection (DELETE ${CONNECTION}).`,
        method: "DELETE",
        path: CONNECTION,
        operationId: "VirtualNetworkGatewayConnections_Delete",
      },
      connectionSchema,
      (c, p): Promise<void> => c.deleteConnection(p)
    ),
    makeTool(
      client,
      {
        name: "virtual_network_gateway_connections_get",
        description: `Gets the specified virtual network gateway connection by resource group (GET ${CONNECTION}).`,
        method: "GET",
        path: CONNECTION,
        operationId: "VirtualNetworkGatewayConnections_Get",
      },
      connectionSchema,
      (c, p): Promise<VirtualNetworkGatewayConnection> => c.getConnection(p)
    ),
    makeTool(
      client,
      {
        name: "virtual_network_gateway_connections_update_tags",
        description: `Updates a virtual network gateway connection tags (PATCH ${CONNECTION}).`,
        method: "PATCH",
        path: CONNECTION,
        operationId: "VirtualNetworkGatewayConnections_UpdateTags",
      },
      connectionTagsSchema,
      (c, p): Promise<VirtualNetworkGatewayConnection> => c.updateConnectionTags(p)
    ),
    makeTool(
      client,
      {
        name: "virtual_network_gateway_connections_create_or_update",
        description: `Creates or updates a virtual network gateway connection in the specified resource group (PUT ${CONNECTION}).`,
        method: "PUT",
        path: CONNECTION,
        operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate",
      },
      connectionCreateSchema,
      (c, p): Promise<VirtualNetworkGatewayConnection> => c.createOrUpdateConnection(p)
    ),
    makeTool(
      client,
      {
        name: "virtual_network_gateway_connections_get_shared_key",
        description: `Retrieves information about the specified virtual network gateway connection shared key (GET ${CONNECTION}/sharedkey).`,
        method: "GET",
        path: `${CONNECTION}/sharedkey`,
        operationId: "VirtualNetworkGatewayConnections_GetSharedKey",
      },
      connectionSchema,
      (c, p): Promise<ConnectionSharedKey> => c.getConnectionSharedKey(p)
    ),
    makeTool(
      client,
      {
        name: "virtual_network_gateway_connections_set_shared_key",
        description: `Sets the virtual network gateway connection shared key (PUT ${CONNECTION}/sharedkey).`,
        method: "PUT",
        path: `${CONNECTION}/sharedkey`,
        operationId: "VirtualNetworkGatewayConnections_SetSharedKey",
      },
      connectionSharedKeySchema,
      (c, p): Promise<ConnectionSharedKey> => c.setConnectionSharedKey(p)
    ),
    makeTool(
      client,
      {
        name: "virtual_network_gateway_connections_reset_shared_key",
        description: `Resets the virtual network gateway connection shared key (POST ${CONNECTION}/sharedkey/reset).`,
        method: "POST",
        path: `${CONNECTION}/sharedkey/reset`,
        operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
      },
      connectionResetKeySchema,
      (c, p): Promise<ConnectionResetSharedKey | undefined> => c.resetConnectionSharedKey(p)
    ),
    makeTool(
      client,
      {
        name: "virtual_network_gateways_vpn_device_configuration_script",
        description: `Gets a xml format representation for vpn device configuration script (POST ${CONNECTION}/vpndeviceconfigurationscript).`,
        method: "POST",
        path: `${CONNECTION}/vpndeviceconfigurationscript`,
        operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript",
      },
      deviceScriptSchema,
      (c, p): Promise<string> => c.vpnDeviceConfigurationScript(p)
    ),
    makeTool(
      client,
      {
        name: "local_network_gateways_list",
        description: `Gets all the local network gateways in a resource group (GET ${LOCAL_GATEWAYS}).`,
        method: "GET",
        path: LOCAL_GATEWAYS,
        operationId: "LocalNetworkGateways_List",
      },
      groupSchema,
      (c, p): Promise<LocalNetworkGatewayListResult> => c.listLocalNetworkGateways(p)
    ),
    makeTool(
      client,
      {
        name: "local_network_gateways_delete",
        description: `Deletes the specified local network gateway (DELETE ${LOCAL_GATEWAY}).`,
        method: "DELETE",
        path: LOCAL_GATEWAY,
        operationId: "LocalNetworkGateways_Delete",
      },
      localGatewaySchema,
      (c, p): Promise<void> => c.deleteLocalNetworkGateway(p)
    ),
    makeTool(
      client,
      {
        name: "local_network_gateways_get",
        description: `Gets the specified local network gateway in a resource group (GET ${LOCAL_GATEWAY}).`,
        method: "GET",
        path: LOCAL_GATEWAY,
        operationId: "LocalNetworkGateways_Get",
      },
      localGatewaySchema,
      (c, p): Promise<LocalNetworkGateway> => c.getLocalNetworkGateway(p)
    ),
    makeTool(
      client,
      {
        name: "local_network_gateways_update_tags",
        description: `Updates a local network gateway tags (PATCH ${LOCAL_GATEWAY}).`,
        method: "PATCH",
        path: LOCAL_GATEWAY,
        operationId: "LocalNetworkGateways_UpdateTags",
      },
      localGatewayTagsSchema,
      (c, p): Promise<LocalNetworkGateway> => c.updateLocalNetworkGatewayTags(p)
    ),
    makeTool(
      client,
      {
        name: "local_network_gateways_create_or_update",
        description: `Creates or updates a local network gateway in the specified resource group (PUT ${LOCAL_GATEWAY}).`,
        method: "PUT",
        path: LOCAL_GATEWAY,
        operationId: "LocalNetworkGateways_CreateOrUpdate",
      },
      localGatewayCreateSchema,
      (c, p): Promise<LocalNetworkGateway> => c.createOrUpdateLocalNetworkGateway(p)
    ),
    makeTool(
      client,
      {
        name: "virtual_network_gateways_list",
        description: `Gets all virtual network gateways by resource group (GET ${GATEWAYS}).`,
        method: "GET",
        path: GATEWAYS,
        operationId: "VirtualNetworkGateways_List",
      },
      groupSchema,
      (c, p): Promise<VirtualNetworkGatewayListResult> => c.listVirtualNetworkGateways(p)
    ),
    makeTool(
      client,
      {
        name: "virtual_network_gateways_delete",
        description: `Deletes the specified virtual network gateway (DELETE ${GATEWAY}).`,
        method: "DELETE",
        path: GATEWAY,
        operationId: "VirtualNetworkGateways_Delete",
      },
      gatewaySchema,
      (c, p): Promise<void> => c.deleteVirtualNetworkGateway(p)
    ),
    makeTool(
      client,
      {
        name: "virtual_network_gateways_get",
        description: `Gets the specified virtual network gateway by resource group (GET ${GATEWAY}).`,
        method: "GET",
        path: GATEWAY,
        operationId: "VirtualNetworkGateways_Get",
      },
      gatewaySchema,
      (c, p): Promise<VirtualNetworkGateway> => c.getVirtualNetworkGateway(p)
    ),
    makeTool(
      client,
      {
        name: "virtual_network_gateways_update_tags",
        description: `Updates a virtual network gateway tags (PATCH ${GATEWAY}).`,
        method: "PATCH",
        path: GATEWAY,
        operationId: "VirtualNetworkGateways_UpdateTags",
      },
      gatewayTagsSchema,
      (c, p): Promise<VirtualNetworkGateway> => c.updateVirtualNetworkGatewayTags(p)
    ),
    makeTool(
      client,
      {
        name: "virtual_network_gateways_create_or_update",
        description: `Creates or updates a virtual network gateway in the specified resource group (PUT ${GATEWAY}).`,
        method: "PUT",
        path: GATEWAY,
        operationId: "VirtualNetworkGateways_CreateOrUpdate",
      },
      gatewayCreateSchema,
      (c, p): Promise<VirtualNetworkGateway> => c.createOrUpdateVirtualNetworkGateway(p)
    ),
    makeTool(
      client,
      {
        name: "virtual_network_gateways_list_connections",
        description: `Gets all the connections in a virtual network gateway (GET ${GATEWAY}/connections).`,
        method: "GET",
        path: `${GATEWAY}/connections`,
        operationId: "VirtualNetworkGateways_ListConnections",
      },
      gatewaySchema,
      (c, p): Promise<VirtualNetworkGatewayListConnectionsResult> => c.listVirtualNetworkGatewayConnections(p)
    ),
    makeTool(
      client,
      {
        name: "virtual_network_gateways_generate_vpn_client_package",
        description: `Generates VPN client package for P2S client of the virtual network gateway (POST ${GATEWAY}/generatevpnclientpackage).`,
        method: "POST",
        path: `${GATEWAY}/generatevpnclientpackage`,
        operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
      },
      gatewayClientPackageSchema,
      (c, p): Promise<string> => c.generateVpnClientPackage(p)
    ),
    makeTool(
      client,
      {
        name: "virtual_network_gateways_generate_vpn_profile",
        description: `Generates VPN profile for P2S client of the virtual network gateway (POST ${GATEWAY}/generatevpnprofile).`,
        method: "POST",
        path: `${GATEWAY}/generatevpnprofile`,
        operationId: "VirtualNetworkGateways_GenerateVpnProfile",
      },
      gatewayClientPackageSchema,
      (c, p): Promise<string> => c.generateVpnProfile(p)
    ),
    makeTool(
      client,
      {
        name: "virtual_network_gateways_get_advertised_routes",
        description: `Retrieves a list of routes the virtual network gateway is advertising to the specified peer (POST ${GATEWAY}/getAdvertisedRoutes).`,
        method: "POST",
        path: `${GATEWAY}/getAdvertisedRoutes`,
        operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
      },
      gatewayAdvertisedRoutesSchema,
      (c, p): Promise<GatewayRouteListResult> => c.getAdvertisedRoutes(p)
    ),
    makeTool(
      client,
      {
        name: "virtual_network_gateways_get_bgp_peer_status",
        description: `Retrieves the status of all BGP peers (POST ${GATEWAY}/getBgpPeerStatus).`,
        method: "POST",
        path: `${GATEWAY}/getBgpPeerStatus`,
        operationId: "VirtualNetworkGateways_GetBgpPeerStatus",
      },
      gatewayBgpPeerSchema,
      (c, p): Promise<BgpPeerStatusListResult> => c.getBgpPeerStatus(p)
    ),
    makeTool(
      client,
      {
        name: "virtual_network_gateways_get_learned_routes",
        description: `Retrieves a list of routes the virtual network gateway has learned (POST ${GATEWAY}/getLearnedRoutes).`,
        method: "POST",
        path: `${GATEWAY}/getLearnedRoutes`,
        operationId: "VirtualNetworkGateways_GetLearnedRoutes",
      },
      gatewaySchema,
      (c, p): Promise<GatewayRouteListResult> => c.getLearnedRoutes(p)
    ),
    makeTool(
      client,
      {
        name: "virtual_network_gateways_get_vpnclient_ipsec_parameters",
        description: `Retrieves the vpnclient ipsec policy for P2S client of the virtual network gateway (POST ${GATEWAY}/getvpnclientipsecparameters).`,
        method: "POST",
        path: `${GATEWAY}/getvpnclientipsecparameters`,
        operationId: "VirtualNetworkGateways_GetVpnclientIpsecParameters",
      },
      gatewaySchema,
      (c, p): Promise<VpnClientIPsecParameters> => c.getVpnclientIpsecParameters(p)
    ),
    makeTool(
      client,
      {
        name: "virtual_network_gateways_get_vpn_profile_package_url",
        description: `Gets pre-generated VPN profile for P2S client of the virtual network gateway (POST ${GATEWAY}/getvpnprofilepackageurl).`,
        method: "POST",
        path: `${GATEWAY}/getvpnprofilepackageurl`,
        operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl",
      },
      gatewaySchema,
      (c, p): Promise<string> => c.getVpnProfilePackageUrl(p)
    ),
    makeTool(
      client,
      {
        name: "virtual_network_gateways_reset",
        description: `Resets the primary of the virtual network gateway in the specified resource group (POST ${GATEWAY}/reset).`,
        method: "POST",
        path: `${GATEWAY}/reset`,
        operationId: "VirtualNetworkGateways_Reset",
      },
      gatewayResetSchema,
      (c, p): Promise<VirtualNetworkGateway> => c.resetVirtualNetworkGateway(p)
    ),
    makeTool(
      client,
      {
        name: "virtual_network_gateways_reset_vpn_client_shared_key",
        description: `Resets the VPN client shared key of the virtual network gateway (POST ${GATEWAY}/resetvpnclientsharedkey).`,
        method: "POST",
        path: `${GATEWAY}/resetvpnclientsharedkey`,
        operationId: "VirtualNetworkGateways_ResetVpnClientSharedKey",
      },
      gatewaySchema,
      (c, p): Promise<void> => c.resetVpnClientSharedKey(p)
    ),
    makeTool(
      client,
      {
        name: "virtual_network_gateways_set_vpnclient_ipsec_parameters",
        description: `Sets the vpnclient ipsec policy for P2S client of virtual network gateway (POST ${GATEWAY}/setvpnclientipsecparameters).`,
        method: "POST",
        path: `${GATEWAY}/setvpnclientipsecparameters`,
        operationId: "VirtualNetworkGateways_SetVpnclientIpsecParameters",
      },
      gatewayIpsecSetSchema,
      (c, p): Promise<VpnClientIPsecParameters> => c.setVpnclientIpsecParameters(p)
    ),
    makeTool(
      client,
      {
        name: "virtual_network_gateways_supported_vpn_devices",
        description: `Gets a xml format representation for supported vpn devices (POST ${GATEWAY}/supportedvpndevices).`,
        method: "POST",
        path: `${GATEWAY}/supportedvpndevices`,
        operationId: "VirtualNetworkGateways_SupportedVpnDevices",
      },
      gatewaySchema,
      (c, p): Promise<string> => c.supportedVpnDevices(p)
    ),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NetworkManagementClient): McpServer {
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
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NetworkManagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NetworkManagementClient());

export type { ClientOptions, TokenProvider };
