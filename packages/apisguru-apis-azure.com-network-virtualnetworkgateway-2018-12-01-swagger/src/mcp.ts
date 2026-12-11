import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BgpPeerStatusListResult,
  type ClientOptions,
  type ConnectionResetSharedKey,
  type ConnectionSharedKey,
  type GatewayRouteListResult,
  type ListResult,
  type LocalNetworkGateway,
  type VirtualNetworkGateway,
  type VirtualNetworkGatewayConnection,
  type VpnClientIPsecParameters,
} from "./client";
import {
  MAX_PARAM_LENGTH,
  assertSafeJsonPayload,
  assertSafePathParam,
  assertSafeQueryValue,
  redactSecrets,
} from "./security";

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

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2018-12-01-swagger";
const SERVER_VERSION = "2018-12-01";

const CONNECTIONS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections";
const CONNECTION = `${CONNECTIONS}/{virtualNetworkGatewayConnectionName}`;
const LOCAL_GATEWAYS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways";
const LOCAL_GATEWAY = `${LOCAL_GATEWAYS}/{localNetworkGatewayName}`;
const GATEWAYS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways";
const GATEWAY = `${GATEWAYS}/{virtualNetworkGatewayName}`;

/** A bounded string that cannot carry traversal, CRLF or oversized input. */
function safeText(label: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(MAX_PARAM_LENGTH)
    .refine(
      (value: string) => {
        try {
          assertSafePathParam(label, value);
          return true;
        } catch {
          return false;
        }
      },
      { message: `Unsafe value for ${label}` }
    );
}

/** A bounded query string that cannot carry CRLF injection. */
function safeQuery(label: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(MAX_PARAM_LENGTH)
    .refine(
      (value: string) => {
        try {
          assertSafeQueryValue(label, value);
          return true;
        } catch {
          return false;
        }
      },
      { message: `Unsafe value for ${label}` }
    );
}

/**
 * A JSON object payload with a bounded depth/size and without
 * prototype-polluting keys. `z.custom` inspects the raw input, so a
 * `__proto__` own key is still visible (a parsed record would hide it).
 */
const safeJsonObject = z
  .custom<Record<string, unknown>>(
    (value) => {
      if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
      try {
        assertSafeJsonPayload(value);
        return true;
      } catch {
        return false;
      }
    },
    { message: "Unsafe JSON payload" }
  )
  .describe("Azure resource payload");

const subscriptionId = z
  .string()
  .max(MAX_PARAM_LENGTH)
  .optional()
  .refine(
    (value: string | undefined) => {
      if (value === undefined || value.length === 0) return true;
      try {
        assertSafePathParam("subscriptionId", value);
        return true;
      } catch {
        return false;
      }
    },
    { message: "Unsafe value for subscriptionId" }
  )
  .describe("Azure subscription id (defaults to the client subscription)");
const resourceGroupName = safeText("resourceGroupName").describe("Resource group name");
const connectionName = safeText("virtualNetworkGatewayConnectionName").describe(
  "Virtual network gateway connection name"
);
const localGatewayName = safeText("localNetworkGatewayName").describe("Local network gateway name");
const gatewayName = safeText("virtualNetworkGatewayName").describe("Virtual network gateway name");
const tags = z
  .record(z.string().max(MAX_PARAM_LENGTH), z.string().max(MAX_PARAM_LENGTH))
  .refine((value: Record<string, string>) => Object.keys(value).length <= 64, { message: "Too many tags" })
  .optional()
  .describe("Resource tags to apply");
const peerOptional = safeQuery("peer").optional().describe("Peer IP address");
const peerRequired = safeQuery("peer").describe("Peer IP address");
const gatewayVip = safeQuery("gatewayVip").optional().describe("Virtual network gateway VIP address");

const connectionParams = { subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName: connectionName };
const localParams = { subscriptionId, resourceGroupName, localNetworkGatewayName: localGatewayName };
const gatewayParams = { subscriptionId, resourceGroupName, virtualNetworkGatewayName: gatewayName };

const resourceBody = safeJsonObject;
const vpnClientShape = {
  authenticationMethod: z.enum(["EAPTLS", "EAPMSCHAPv2"]).optional(),
  clientRootCertificates: z.array(z.string().max(MAX_PARAM_LENGTH)).max(16).optional(),
  processorArchitecture: z.enum(["Amd64", "X86"]).optional(),
  radiusServerAuthCertificate: z.string().max(MAX_PARAM_LENGTH).optional(),
};
const deviceScriptShape = {
  vendor: z.string().max(256).optional(),
  deviceFamily: z.string().max(256).optional(),
  firmwareVersion: z.string().max(256).optional(),
};
const ipsecShape = {
  saLifeTimeSeconds: z.number().int().nonnegative().max(2_147_483_647),
  saDataSizeKilobytes: z.number().int().nonnegative().max(2_147_483_647),
  ipsecEncryption: z.string().min(1).max(64),
  ipsecIntegrity: z.string().min(1).max(64),
  ikeEncryption: z.string().min(1).max(64),
  ikeIntegrity: z.string().min(1).max(64),
  dhGroup: z.string().min(1).max(64),
  pfsGroup: z.string().min(1).max(64),
};

function textResult(data: unknown): McpToolResult {
  let text = "OK";
  if (typeof data === "string") {
    text = data;
  } else if (data !== undefined) {
    text = JSON.stringify(data) ?? "OK";
  }
  return { content: [{ type: "text", text: redactSecrets(text) }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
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
    const fields = parsed.error.issues.map((issue) => issue.path.join(".") || "input").join(", ");
    return errorResult(new Error(`Invalid input: ${fields}`));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const groupListSchema = z.object({ subscriptionId, resourceGroupName }).strict();
  const connSchema = z.object(connectionParams).strict();
  const connTagsSchema = z.object({ ...connectionParams, tags }).strict();
  const connBodySchema = z.object({ ...connectionParams, body: resourceBody }).strict();
  const connKeySchema = z
    .object({ ...connectionParams, value: z.string().min(1).max(MAX_PARAM_LENGTH).describe("Shared key value") })
    .strict();
  const connResetSchema = z
    .object({ ...connectionParams, keyLength: z.number().int().min(1).max(128).describe("New key length (1-128)") })
    .strict();
  const connScriptSchema = z.object({ ...connectionParams, ...deviceScriptShape }).strict();
  const localSchema = z.object(localParams).strict();
  const localTagsSchema = z.object({ ...localParams, tags }).strict();
  const localBodySchema = z.object({ ...localParams, body: resourceBody }).strict();
  const gatewaySchema = z.object(gatewayParams).strict();
  const gatewayTagsSchema = z.object({ ...gatewayParams, tags }).strict();
  const gatewayBodySchema = z.object({ ...gatewayParams, body: resourceBody }).strict();
  const gatewayPeerSchema = z.object({ ...gatewayParams, peer: peerOptional }).strict();
  const gatewayRequiredPeerSchema = z.object({ ...gatewayParams, peer: peerRequired }).strict();
  const gatewayVipSchema = z.object({ ...gatewayParams, gatewayVip }).strict();
  const gatewayVpnClientSchema = z.object({ ...gatewayParams, ...vpnClientShape }).strict();
  const gatewayIpsecSchema = z.object({ ...gatewayParams, ...ipsecShape }).strict();

  return [
    {
      name: "virtual_network_gateway_connections_list",
      description: "List all virtual network gateway connections in a resource group.",
      method: "GET",
      path: CONNECTIONS,
      operationId: "VirtualNetworkGatewayConnections_List",
      inputSchema: groupListSchema,
      handler: (input) =>
        run(groupListSchema, input, (p): Promise<ListResult<VirtualNetworkGatewayConnection>> =>
          client.virtualNetworkGatewayConnectionsList(p.subscriptionId ?? "", p.resourceGroupName)
        ),
    },
    {
      name: "virtual_network_gateway_connections_delete",
      description: "Delete the specified virtual network gateway connection.",
      method: "DELETE",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_Delete",
      inputSchema: connSchema,
      handler: (input) =>
        run(connSchema, input, (p): Promise<void> =>
          client.virtualNetworkGatewayConnectionsDelete(
            p.subscriptionId ?? "",
            p.resourceGroupName,
            p.virtualNetworkGatewayConnectionName
          )
        ),
    },
    {
      name: "virtual_network_gateway_connections_get",
      description: "Get the specified virtual network gateway connection by resource group.",
      method: "GET",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_Get",
      inputSchema: connSchema,
      handler: (input) =>
        run(connSchema, input, (p): Promise<VirtualNetworkGatewayConnection> =>
          client.virtualNetworkGatewayConnectionsGet(
            p.subscriptionId ?? "",
            p.resourceGroupName,
            p.virtualNetworkGatewayConnectionName
          )
        ),
    },
    {
      name: "virtual_network_gateway_connections_update_tags",
      description: "Update tags of a virtual network gateway connection.",
      method: "PATCH",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_UpdateTags",
      inputSchema: connTagsSchema,
      handler: (input) =>
        run(connTagsSchema, input, (p): Promise<VirtualNetworkGatewayConnection> =>
          client.virtualNetworkGatewayConnectionsUpdateTags(
            p.subscriptionId ?? "",
            p.resourceGroupName,
            p.virtualNetworkGatewayConnectionName,
            { tags: p.tags }
          )
        ),
    },
    {
      name: "virtual_network_gateway_connections_create_or_update",
      description: "Create or update a virtual network gateway connection.",
      method: "PUT",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate",
      inputSchema: connBodySchema,
      handler: (input) =>
        run(connBodySchema, input, (p): Promise<VirtualNetworkGatewayConnection> =>
          client.virtualNetworkGatewayConnectionsCreateOrUpdate(
            p.subscriptionId ?? "",
            p.resourceGroupName,
            p.virtualNetworkGatewayConnectionName,
            p.body
          )
        ),
    },
    {
      name: "virtual_network_gateway_connections_get_shared_key",
      description: "Get the shared key of a virtual network gateway connection.",
      method: "GET",
      path: `${CONNECTION}/sharedkey`,
      operationId: "VirtualNetworkGatewayConnections_GetSharedKey",
      inputSchema: connSchema,
      handler: (input) =>
        run(connSchema, input, (p): Promise<ConnectionSharedKey> =>
          client.virtualNetworkGatewayConnectionsGetSharedKey(
            p.subscriptionId ?? "",
            p.resourceGroupName,
            p.virtualNetworkGatewayConnectionName
          )
        ),
    },
    {
      name: "virtual_network_gateway_connections_set_shared_key",
      description: "Set the shared key of a virtual network gateway connection.",
      method: "PUT",
      path: `${CONNECTION}/sharedkey`,
      operationId: "VirtualNetworkGatewayConnections_SetSharedKey",
      inputSchema: connKeySchema,
      handler: (input) =>
        run(connKeySchema, input, (p): Promise<ConnectionSharedKey> =>
          client.virtualNetworkGatewayConnectionsSetSharedKey(
            p.subscriptionId ?? "",
            p.resourceGroupName,
            p.virtualNetworkGatewayConnectionName,
            { value: p.value }
          )
        ),
    },
    {
      name: "virtual_network_gateway_connections_reset_shared_key",
      description: "Reset the shared key of a virtual network gateway connection.",
      method: "POST",
      path: `${CONNECTION}/sharedkey/reset`,
      operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
      inputSchema: connResetSchema,
      handler: (input) =>
        run(connResetSchema, input, (p): Promise<ConnectionResetSharedKey> =>
          client.virtualNetworkGatewayConnectionsResetSharedKey(
            p.subscriptionId ?? "",
            p.resourceGroupName,
            p.virtualNetworkGatewayConnectionName,
            { keyLength: p.keyLength }
          )
        ),
    },
    {
      name: "virtual_network_gateways_vpn_device_configuration_script",
      description: "Get an XML VPN device configuration script for a connection.",
      method: "POST",
      path: `${CONNECTION}/vpndeviceconfigurationscript`,
      operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript",
      inputSchema: connScriptSchema,
      handler: (input) =>
        run(connScriptSchema, input, (p): Promise<string> =>
          client.virtualNetworkGatewaysVpnDeviceConfigurationScript(
            p.subscriptionId ?? "",
            p.resourceGroupName,
            p.virtualNetworkGatewayConnectionName,
            { vendor: p.vendor, deviceFamily: p.deviceFamily, firmwareVersion: p.firmwareVersion }
          )
        ),
    },
    {
      name: "local_network_gateways_list",
      description: "List all local network gateways in a resource group.",
      method: "GET",
      path: LOCAL_GATEWAYS,
      operationId: "LocalNetworkGateways_List",
      inputSchema: groupListSchema,
      handler: (input) =>
        run(groupListSchema, input, (p): Promise<ListResult<LocalNetworkGateway>> =>
          client.localNetworkGatewaysList(p.subscriptionId ?? "", p.resourceGroupName)
        ),
    },
    {
      name: "local_network_gateways_delete",
      description: "Delete the specified local network gateway.",
      method: "DELETE",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_Delete",
      inputSchema: localSchema,
      handler: (input) =>
        run(localSchema, input, (p): Promise<void> =>
          client.localNetworkGatewaysDelete(p.subscriptionId ?? "", p.resourceGroupName, p.localNetworkGatewayName)
        ),
    },
    {
      name: "local_network_gateways_get",
      description: "Get the specified local network gateway.",
      method: "GET",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_Get",
      inputSchema: localSchema,
      handler: (input) =>
        run(localSchema, input, (p): Promise<LocalNetworkGateway> =>
          client.localNetworkGatewaysGet(p.subscriptionId ?? "", p.resourceGroupName, p.localNetworkGatewayName)
        ),
    },
    {
      name: "local_network_gateways_update_tags",
      description: "Update tags of a local network gateway.",
      method: "PATCH",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_UpdateTags",
      inputSchema: localTagsSchema,
      handler: (input) =>
        run(localTagsSchema, input, (p): Promise<LocalNetworkGateway> =>
          client.localNetworkGatewaysUpdateTags(
            p.subscriptionId ?? "",
            p.resourceGroupName,
            p.localNetworkGatewayName,
            { tags: p.tags }
          )
        ),
    },
    {
      name: "local_network_gateways_create_or_update",
      description: "Create or update a local network gateway.",
      method: "PUT",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_CreateOrUpdate",
      inputSchema: localBodySchema,
      handler: (input) =>
        run(localBodySchema, input, (p): Promise<LocalNetworkGateway> =>
          client.localNetworkGatewaysCreateOrUpdate(
            p.subscriptionId ?? "",
            p.resourceGroupName,
            p.localNetworkGatewayName,
            p.body
          )
        ),
    },
    {
      name: "virtual_network_gateways_list",
      description: "List all virtual network gateways in a resource group.",
      method: "GET",
      path: GATEWAYS,
      operationId: "VirtualNetworkGateways_List",
      inputSchema: groupListSchema,
      handler: (input) =>
        run(groupListSchema, input, (p): Promise<ListResult<VirtualNetworkGateway>> =>
          client.virtualNetworkGatewaysList(p.subscriptionId ?? "", p.resourceGroupName)
        ),
    },
    {
      name: "virtual_network_gateways_delete",
      description: "Delete the specified virtual network gateway.",
      method: "DELETE",
      path: GATEWAY,
      operationId: "VirtualNetworkGateways_Delete",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, (p): Promise<void> =>
          client.virtualNetworkGatewaysDelete(p.subscriptionId ?? "", p.resourceGroupName, p.virtualNetworkGatewayName)
        ),
    },
    {
      name: "virtual_network_gateways_get",
      description: "Get the specified virtual network gateway.",
      method: "GET",
      path: GATEWAY,
      operationId: "VirtualNetworkGateways_Get",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, (p): Promise<VirtualNetworkGateway> =>
          client.virtualNetworkGatewaysGet(p.subscriptionId ?? "", p.resourceGroupName, p.virtualNetworkGatewayName)
        ),
    },
    {
      name: "virtual_network_gateways_update_tags",
      description: "Update tags of a virtual network gateway.",
      method: "PATCH",
      path: GATEWAY,
      operationId: "VirtualNetworkGateways_UpdateTags",
      inputSchema: gatewayTagsSchema,
      handler: (input) =>
        run(gatewayTagsSchema, input, (p): Promise<VirtualNetworkGateway> =>
          client.virtualNetworkGatewaysUpdateTags(
            p.subscriptionId ?? "",
            p.resourceGroupName,
            p.virtualNetworkGatewayName,
            { tags: p.tags }
          )
        ),
    },
    {
      name: "virtual_network_gateways_create_or_update",
      description: "Create or update a virtual network gateway.",
      method: "PUT",
      path: GATEWAY,
      operationId: "VirtualNetworkGateways_CreateOrUpdate",
      inputSchema: gatewayBodySchema,
      handler: (input) =>
        run(gatewayBodySchema, input, (p): Promise<VirtualNetworkGateway> =>
          client.virtualNetworkGatewaysCreateOrUpdate(
            p.subscriptionId ?? "",
            p.resourceGroupName,
            p.virtualNetworkGatewayName,
            p.body
          )
        ),
    },
    {
      name: "virtual_network_gateways_list_connections",
      description: "List all connections of a virtual network gateway.",
      method: "GET",
      path: `${GATEWAY}/connections`,
      operationId: "VirtualNetworkGateways_ListConnections",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, (p): Promise<ListResult<VirtualNetworkGatewayConnection>> =>
          client.virtualNetworkGatewaysListConnections(
            p.subscriptionId ?? "",
            p.resourceGroupName,
            p.virtualNetworkGatewayName
          )
        ),
    },
    {
      name: "virtual_network_gateways_generate_vpn_client_package",
      description: "Generate a VPN client package for a P2S client.",
      method: "POST",
      path: `${GATEWAY}/generatevpnclientpackage`,
      operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
      inputSchema: gatewayVpnClientSchema,
      handler: (input) =>
        run(gatewayVpnClientSchema, input, (p): Promise<string> =>
          client.virtualNetworkGatewaysGeneratevpnclientpackage(
            p.subscriptionId ?? "",
            p.resourceGroupName,
            p.virtualNetworkGatewayName,
            {
              authenticationMethod: p.authenticationMethod,
              clientRootCertificates: p.clientRootCertificates,
              processorArchitecture: p.processorArchitecture,
              radiusServerAuthCertificate: p.radiusServerAuthCertificate,
            }
          )
        ),
    },
    {
      name: "virtual_network_gateways_generate_vpn_profile",
      description: "Generate a VPN profile for a P2S client (IKEv2 and radius auth).",
      method: "POST",
      path: `${GATEWAY}/generatevpnprofile`,
      operationId: "VirtualNetworkGateways_GenerateVpnProfile",
      inputSchema: gatewayVpnClientSchema,
      handler: (input) =>
        run(gatewayVpnClientSchema, input, (p): Promise<string> =>
          client.virtualNetworkGatewaysGenerateVpnProfile(
            p.subscriptionId ?? "",
            p.resourceGroupName,
            p.virtualNetworkGatewayName,
            {
              authenticationMethod: p.authenticationMethod,
              clientRootCertificates: p.clientRootCertificates,
              processorArchitecture: p.processorArchitecture,
              radiusServerAuthCertificate: p.radiusServerAuthCertificate,
            }
          )
        ),
    },
    {
      name: "virtual_network_gateways_get_advertised_routes",
      description: "List routes the virtual network gateway advertises to a peer.",
      method: "POST",
      path: `${GATEWAY}/getAdvertisedRoutes`,
      operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
      inputSchema: gatewayRequiredPeerSchema,
      handler: (input) =>
        run(gatewayRequiredPeerSchema, input, (p): Promise<GatewayRouteListResult> =>
          client.virtualNetworkGatewaysGetAdvertisedRoutes(
            p.subscriptionId ?? "",
            p.resourceGroupName,
            p.virtualNetworkGatewayName,
            p.peer
          )
        ),
    },
    {
      name: "virtual_network_gateways_get_bgp_peer_status",
      description: "Retrieve the status of all BGP peers of a virtual network gateway.",
      method: "POST",
      path: `${GATEWAY}/getBgpPeerStatus`,
      operationId: "VirtualNetworkGateways_GetBgpPeerStatus",
      inputSchema: gatewayPeerSchema,
      handler: (input) =>
        run(gatewayPeerSchema, input, (p): Promise<BgpPeerStatusListResult> =>
          client.virtualNetworkGatewaysGetBgpPeerStatus(
            p.subscriptionId ?? "",
            p.resourceGroupName,
            p.virtualNetworkGatewayName,
            p.peer
          )
        ),
    },
    {
      name: "virtual_network_gateways_get_learned_routes",
      description: "List routes learned by the virtual network gateway, including BGP peers.",
      method: "POST",
      path: `${GATEWAY}/getLearnedRoutes`,
      operationId: "VirtualNetworkGateways_GetLearnedRoutes",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, (p): Promise<GatewayRouteListResult> =>
          client.virtualNetworkGatewaysGetLearnedRoutes(
            p.subscriptionId ?? "",
            p.resourceGroupName,
            p.virtualNetworkGatewayName
          )
        ),
    },
    {
      name: "virtual_network_gateways_get_vpnclient_ipsec_parameters",
      description: "Get the VPN client IPSec policy of a virtual network gateway.",
      method: "POST",
      path: `${GATEWAY}/getvpnclientipsecparameters`,
      operationId: "VirtualNetworkGateways_GetVpnclientIpsecParameters",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, (p): Promise<VpnClientIPsecParameters> =>
          client.virtualNetworkGatewaysGetVpnclientIpsecParameters(
            p.subscriptionId ?? "",
            p.resourceGroupName,
            p.virtualNetworkGatewayName
          )
        ),
    },
    {
      name: "virtual_network_gateways_get_vpn_profile_package_url",
      description: "Get the pre-generated VPN profile package URL for a P2S client.",
      method: "POST",
      path: `${GATEWAY}/getvpnprofilepackageurl`,
      operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, (p): Promise<string> =>
          client.virtualNetworkGatewaysGetVpnProfilePackageUrl(
            p.subscriptionId ?? "",
            p.resourceGroupName,
            p.virtualNetworkGatewayName
          )
        ),
    },
    {
      name: "virtual_network_gateways_reset",
      description: "Reset the primary of a virtual network gateway.",
      method: "POST",
      path: `${GATEWAY}/reset`,
      operationId: "VirtualNetworkGateways_Reset",
      inputSchema: gatewayVipSchema,
      handler: (input) =>
        run(gatewayVipSchema, input, (p): Promise<VirtualNetworkGateway> =>
          client.virtualNetworkGatewaysReset(
            p.subscriptionId ?? "",
            p.resourceGroupName,
            p.virtualNetworkGatewayName,
            p.gatewayVip
          )
        ),
    },
    {
      name: "virtual_network_gateways_reset_vpn_client_shared_key",
      description: "Reset the VPN client shared key of a virtual network gateway.",
      method: "POST",
      path: `${GATEWAY}/resetvpnclientsharedkey`,
      operationId: "VirtualNetworkGateways_ResetVpnClientSharedKey",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, (p): Promise<void> =>
          client.virtualNetworkGatewaysResetVpnClientSharedKey(
            p.subscriptionId ?? "",
            p.resourceGroupName,
            p.virtualNetworkGatewayName
          )
        ),
    },
    {
      name: "virtual_network_gateways_set_vpnclient_ipsec_parameters",
      description: "Set the VPN client IPSec policy of a virtual network gateway.",
      method: "POST",
      path: `${GATEWAY}/setvpnclientipsecparameters`,
      operationId: "VirtualNetworkGateways_SetVpnclientIpsecParameters",
      inputSchema: gatewayIpsecSchema,
      handler: (input) =>
        run(gatewayIpsecSchema, input, (p): Promise<VpnClientIPsecParameters> =>
          client.virtualNetworkGatewaysSetVpnclientIpsecParameters(
            p.subscriptionId ?? "",
            p.resourceGroupName,
            p.virtualNetworkGatewayName,
            {
              saLifeTimeSeconds: p.saLifeTimeSeconds,
              saDataSizeKilobytes: p.saDataSizeKilobytes,
              ipsecEncryption: p.ipsecEncryption,
              ipsecIntegrity: p.ipsecIntegrity,
              ikeEncryption: p.ikeEncryption,
              ikeIntegrity: p.ikeIntegrity,
              dhGroup: p.dhGroup,
              pfsGroup: p.pfsGroup,
            }
          )
        ),
    },
    {
      name: "virtual_network_gateways_supported_vpn_devices",
      description: "Get an XML representation of the supported VPN devices.",
      method: "POST",
      path: `${GATEWAY}/supportedvpndevices`,
      operationId: "VirtualNetworkGateways_SupportedVpnDevices",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, (p): Promise<string> =>
          client.virtualNetworkGatewaysSupportedVpnDevices(
            p.subscriptionId ?? "",
            p.resourceGroupName,
            p.virtualNetworkGatewayName
          )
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
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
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
