import { z } from "zod";
import {
  ApiError,
  VirtualNetworkGatewayClient,
  type ApiResult,
  type BgpPeerStatusListResult,
  type BgpSettings,
  type ConnectionResetSharedKey,
  type ConnectionSharedKey,
  type GatewayRouteListResult,
  type IpsecPolicy,
  type LocalNetworkGateway,
  type LocalNetworkGatewayListResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2018-08-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Deepest accepted MCP tool input nesting. */
const MAX_INPUT_DEPTH = 32;
/** Largest accepted MCP tool input node count. */
const MAX_INPUT_NODES = 20_000;
/** Longest accepted identifier accepted by the shared MCP schemas. */
const MAX_IDENTIFIER_LENGTH = 1024;
/** Keys that would let attacker-controlled input reach an object prototype. */
const FORBIDDEN_INPUT_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

interface InputBudget {
  nodes: number;
}

/**
 * Reject oversized or deeply nested MCP payloads and any prototype-polluting
 * key before the Zod schema runs, so a hostile client cannot turn schema
 * validation into a denial-of-service amplifier.
 */
function inspectInput(value: unknown, depth: number, budget: InputBudget): void {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error("Input nesting too deep");
  }
  budget.nodes += 1;
  if (budget.nodes > MAX_INPUT_NODES) {
    throw new Error("Input too large");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      inspectInput(entry, depth + 1, budget);
    }
    return;
  }
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_INPUT_KEYS.has(key)) {
      throw new Error(`Prototype pollution key rejected: ${key}`);
    }
    inspectInput(entry, depth + 1, budget);
  }
}

const identifier = z.string().min(1).max(MAX_IDENTIFIER_LENGTH);

const subscriptionId = identifier.describe("The Azure subscription ID.");
const resourceGroupName = identifier.describe("The name of the resource group.");
const connectionName = identifier.describe("The name of the virtual network gateway connection.");
const localGatewayName = identifier.describe("The name of the local network gateway.");
const gatewayName = identifier.describe("The name of the virtual network gateway.");
const tagValue = z.string().max(MAX_IDENTIFIER_LENGTH);

const emptyInput = z.object({}).strict();
const rgInput = z.object({ subscriptionId, resourceGroupName }).strict();
const connectionInput = z
  .object({ subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName: connectionName })
  .strict();
const localGatewayInput = z
  .object({ subscriptionId, resourceGroupName, localNetworkGatewayName: localGatewayName })
  .strict();
const gatewayInput = z
  .object({ subscriptionId, resourceGroupName, virtualNetworkGatewayName: gatewayName })
  .strict();

const resourceIdSchema = z.object({ id: z.string().optional() }).strict();

const tagsSchema = z.object({ tags: z.record(tagValue).optional() }).strict();

const bgpSettingsSchema: z.ZodType<BgpSettings> = z
  .object({
    asn: z.number().int().optional(),
    bgpPeeringAddress: z.string().optional(),
    peerWeight: z.number().int().optional(),
  })
  .strict();

const addressSpaceSchema = z.object({ addressPrefixes: z.array(z.string()).optional() }).strict();

const ipsecPolicySchema: z.ZodType<IpsecPolicy> = z
  .object({
    dhGroup: z.string().optional(),
    ikeEncryption: z.string().optional(),
    ikeIntegrity: z.string().optional(),
    ipsecEncryption: z.string().optional(),
    ipsecIntegrity: z.string().optional(),
    pfsGroup: z.string().optional(),
    saDataSizeKilobytes: z.number().int().optional(),
    saLifeTimeSeconds: z.number().int().optional(),
  })
  .strict();

const vpnClientIpsecParametersSchema: z.ZodType<VpnClientIPsecParameters> = z
  .object({
    dhGroup: z.string().optional(),
    ikeEncryption: z.string().optional(),
    ikeIntegrity: z.string().optional(),
    ipsecEncryption: z.string().optional(),
    ipsecIntegrity: z.string().optional(),
    pfsGroup: z.string().optional(),
    saDataSizeKilobytes: z.number().int().optional(),
    saLifeTimeSeconds: z.number().int().optional(),
  })
  .strict();

const vpnClientParametersSchema: z.ZodType<VpnClientParameters> = z
  .object({
    authenticationMethod: z.enum(["EAPTLS", "EAPMSCHAPv2"]).optional(),
    clientRootCertificates: z.array(z.string()).optional(),
    processorArchitecture: z.enum(["Amd64", "X86"]).optional(),
    radiusServerAuthCertificate: z.string().optional(),
  })
  .strict();

const vpnDeviceScriptParametersSchema: z.ZodType<VpnDeviceScriptParameters> = z
  .object({
    deviceFamily: z.string().optional(),
    firmwareVersion: z.string().optional(),
    vendor: z.string().optional(),
  })
  .strict();

const sharedKeySchema: z.ZodType<ConnectionSharedKey> = z
  .object({ id: z.string().optional(), value: z.string() })
  .strict();

const resetSharedKeySchema: z.ZodType<ConnectionResetSharedKey> = z
  .object({ keyLength: z.number().int().min(1).max(128) })
  .strict();

const localGatewayPropertiesSchema = z
  .object({
    bgpSettings: bgpSettingsSchema.optional(),
    gatewayIpAddress: z.string().optional(),
    localNetworkAddressSpace: addressSpaceSchema.optional(),
    provisioningState: z.string().optional(),
    resourceGuid: z.string().optional(),
  })
  .strict();

const localGatewaySchema: z.ZodType<LocalNetworkGateway> = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(tagValue).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: localGatewayPropertiesSchema.optional(),
  })
  .strict();

const gatewaySkuSchema = z
  .object({
    capacity: z.number().int().optional(),
    name: z.string().optional(),
    tier: z.string().optional(),
  })
  .strict();

const gatewayIpConfigurationSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
        provisioningState: z.string().optional(),
        publicIPAddress: resourceIdSchema.optional(),
        subnet: resourceIdSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const vpnClientConfigurationSchema = z
  .object({
    radiusServerAddress: z.string().optional(),
    radiusServerSecret: z.string().optional(),
    vpnClientAddressPool: addressSpaceSchema.optional(),
    vpnClientIpsecPolicies: z.array(ipsecPolicySchema).optional(),
    vpnClientProtocols: z.array(z.enum(["IkeV2", "SSTP", "OpenVPN"])).optional(),
    vpnClientRevokedCertificates: z
      .array(
        z
          .object({
            id: z.string().optional(),
            name: z.string().optional(),
            etag: z.string().optional(),
            properties: z
              .object({ provisioningState: z.string().optional(), thumbprint: z.string().optional() })
              .strict()
              .optional(),
          })
          .strict()
      )
      .optional(),
    vpnClientRootCertificates: z
      .array(
        z
          .object({
            id: z.string().optional(),
            name: z.string().optional(),
            etag: z.string().optional(),
            properties: z
              .object({ provisioningState: z.string().optional(), publicCertData: z.string() })
              .strict(),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

const gatewayPropertiesSchema = z
  .object({
    activeActive: z.boolean().optional(),
    bgpSettings: bgpSettingsSchema.optional(),
    enableBgp: z.boolean().optional(),
    gatewayDefaultSite: resourceIdSchema.optional(),
    gatewayType: z.enum(["Vpn", "ExpressRoute"]).optional(),
    ipConfigurations: z.array(gatewayIpConfigurationSchema).optional(),
    provisioningState: z.string().optional(),
    resourceGuid: z.string().optional(),
    sku: gatewaySkuSchema.optional(),
    vpnClientConfiguration: vpnClientConfigurationSchema.optional(),
    vpnType: z.enum(["PolicyBased", "RouteBased"]).optional(),
  })
  .strict();

const gatewaySchema: z.ZodType<VirtualNetworkGateway> = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(tagValue).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: gatewayPropertiesSchema.optional(),
  })
  .strict();

const connectionPropertiesSchema = z
  .object({
    authorizationKey: z.string().optional(),
    connectionProtocol: z.enum(["IKEv2", "IKEv1"]).optional(),
    connectionStatus: z.string().optional(),
    connectionType: z.enum(["IPsec", "Vnet2Vnet", "ExpressRoute", "VPNClient"]).optional(),
    egressBytesTransferred: z.number().int().optional(),
    enableBgp: z.boolean().optional(),
    expressRouteGatewayBypass: z.boolean().optional(),
    ingressBytesTransferred: z.number().int().optional(),
    ipsecPolicies: z.array(ipsecPolicySchema).optional(),
    localNetworkGateway2: localGatewaySchema.optional(),
    peer: resourceIdSchema.optional(),
    provisioningState: z.string().optional(),
    resourceGuid: z.string().optional(),
    routingWeight: z.number().int().optional(),
    sharedKey: z.string().optional(),
    usePolicyBasedTrafficSelectors: z.boolean().optional(),
    virtualNetworkGateway1: gatewaySchema.optional(),
    virtualNetworkGateway2: gatewaySchema.optional(),
  })
  .strict();

const connectionSchema: z.ZodType<VirtualNetworkGatewayConnection> = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(tagValue).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: connectionPropertiesSchema.optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "null" : JSON.stringify(data);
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: VirtualNetworkGatewayClient): readonly McpTool[] {
  function mk<S extends z.ZodTypeAny>(
    name: string,
    description: string,
    method: string,
    path: string,
    operationId: string,
    inputSchema: S,
    execute: (input: z.infer<S>) => Promise<ApiResult<unknown>>
  ): McpTool {
    return {
      name,
      description,
      method,
      path,
      operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        try {
          inspectInput(input, 0, { nodes: 0 });
        } catch (error) {
          return errorResult(error);
        }
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(
            new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "))
          );
        }
        try {
          return textResult(await execute(parsed.data));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  }

  return [
    mk(
      "connections_list",
      "Retrieves all virtual network gateway connections in a resource group.",
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections",
      "VirtualNetworkGatewayConnections_List",
      rgInput,
      (input): Promise<ApiResult<VirtualNetworkGatewayConnectionListResult>> =>
        client.listConnections(input.subscriptionId, input.resourceGroupName)
    ),
    mk(
      "connections_delete",
      "Deletes the specified virtual network gateway connection.",
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}",
      "VirtualNetworkGatewayConnections_Delete",
      connectionInput,
      (input): Promise<ApiResult<void>> =>
        client.deleteConnection(
          input.subscriptionId,
          input.resourceGroupName,
          input.virtualNetworkGatewayConnectionName
        )
    ),
    mk(
      "connections_get",
      "Gets the specified virtual network gateway connection by resource group.",
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}",
      "VirtualNetworkGatewayConnections_Get",
      connectionInput,
      (input): Promise<ApiResult<VirtualNetworkGatewayConnection>> =>
        client.getConnection(
          input.subscriptionId,
          input.resourceGroupName,
          input.virtualNetworkGatewayConnectionName
        )
    ),
    mk(
      "connections_update_tags",
      "Updates the tags of a virtual network gateway connection.",
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}",
      "VirtualNetworkGatewayConnections_UpdateTags",
      connectionInput.merge(tagsSchema),
      (input): Promise<ApiResult<VirtualNetworkGatewayConnection>> => {
        const body: TagsObject = { tags: input.tags };
        return client.updateConnectionTags(
          input.subscriptionId,
          input.resourceGroupName,
          input.virtualNetworkGatewayConnectionName,
          body
        );
      }
    ),
    mk(
      "connections_create_or_update",
      "Creates or updates a virtual network gateway connection in a resource group.",
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}",
      "VirtualNetworkGatewayConnections_CreateOrUpdate",
      z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkGatewayConnectionName: connectionName,
          body: connectionSchema.describe("Parameters supplied to create or update the connection."),
        })
        .strict(),
      (input): Promise<ApiResult<VirtualNetworkGatewayConnection>> =>
        client.createOrUpdateConnection(
          input.subscriptionId,
          input.resourceGroupName,
          input.virtualNetworkGatewayConnectionName,
          input.body
        )
    ),
    mk(
      "connections_get_shared_key",
      "Retrieves the shared key of a virtual network gateway connection.",
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey",
      "VirtualNetworkGatewayConnections_GetSharedKey",
      connectionInput,
      (input): Promise<ApiResult<ConnectionSharedKey>> =>
        client.getConnectionSharedKey(
          input.subscriptionId,
          input.resourceGroupName,
          input.virtualNetworkGatewayConnectionName
        )
    ),
    mk(
      "connections_set_shared_key",
      "Sets the shared key of a virtual network gateway connection.",
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey",
      "VirtualNetworkGatewayConnections_SetSharedKey",
      z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkGatewayConnectionName: connectionName,
          body: sharedKeySchema.describe("The shared key value to set."),
        })
        .strict(),
      (input): Promise<ApiResult<ConnectionSharedKey>> =>
        client.setConnectionSharedKey(
          input.subscriptionId,
          input.resourceGroupName,
          input.virtualNetworkGatewayConnectionName,
          input.body
        )
    ),
    mk(
      "connections_reset_shared_key",
      "Resets the shared key of a virtual network gateway connection.",
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset",
      "VirtualNetworkGatewayConnections_ResetSharedKey",
      z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkGatewayConnectionName: connectionName,
          body: resetSharedKeySchema.describe("The length of the shared key to generate."),
        })
        .strict(),
      (input): Promise<ApiResult<ConnectionResetSharedKey>> =>
        client.resetConnectionSharedKey(
          input.subscriptionId,
          input.resourceGroupName,
          input.virtualNetworkGatewayConnectionName,
          input.body
        )
    ),
    mk(
      "gateways_vpn_device_configuration_script",
      "Gets an XML representation of the VPN device configuration script for a connection.",
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/vpndeviceconfigurationscript",
      "VirtualNetworkGateways_VpnDeviceConfigurationScript",
      z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkGatewayConnectionName: connectionName,
          body: vpnDeviceScriptParametersSchema.describe("The VPN device details."),
        })
        .strict(),
      (input): Promise<ApiResult<string>> =>
        client.vpnDeviceConfigurationScript(
          input.subscriptionId,
          input.resourceGroupName,
          input.virtualNetworkGatewayConnectionName,
          input.body
        )
    ),
    mk(
      "local_gateways_list",
      "Gets all local network gateways in a resource group.",
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways",
      "LocalNetworkGateways_List",
      rgInput,
      (input): Promise<ApiResult<LocalNetworkGatewayListResult>> =>
        client.listLocalNetworkGateways(input.subscriptionId, input.resourceGroupName)
    ),
    mk(
      "local_gateways_delete",
      "Deletes the specified local network gateway.",
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}",
      "LocalNetworkGateways_Delete",
      localGatewayInput,
      (input): Promise<ApiResult<void>> =>
        client.deleteLocalNetworkGateway(
          input.subscriptionId,
          input.resourceGroupName,
          input.localNetworkGatewayName
        )
    ),
    mk(
      "local_gateways_get",
      "Gets the specified local network gateway in a resource group.",
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}",
      "LocalNetworkGateways_Get",
      localGatewayInput,
      (input): Promise<ApiResult<LocalNetworkGateway>> =>
        client.getLocalNetworkGateway(
          input.subscriptionId,
          input.resourceGroupName,
          input.localNetworkGatewayName
        )
    ),
    mk(
      "local_gateways_update_tags",
      "Updates the tags of a local network gateway.",
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}",
      "LocalNetworkGateways_UpdateTags",
      localGatewayInput.merge(tagsSchema),
      (input): Promise<ApiResult<LocalNetworkGateway>> => {
        const body: TagsObject = { tags: input.tags };
        return client.updateLocalNetworkGatewayTags(
          input.subscriptionId,
          input.resourceGroupName,
          input.localNetworkGatewayName,
          body
        );
      }
    ),
    mk(
      "local_gateways_create_or_update",
      "Creates or updates a local network gateway in the specified resource group.",
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}",
      "LocalNetworkGateways_CreateOrUpdate",
      z
        .object({
          subscriptionId,
          resourceGroupName,
          localNetworkGatewayName: localGatewayName,
          body: localGatewaySchema.describe("Parameters supplied to create or update the gateway."),
        })
        .strict(),
      (input): Promise<ApiResult<LocalNetworkGateway>> =>
        client.createOrUpdateLocalNetworkGateway(
          input.subscriptionId,
          input.resourceGroupName,
          input.localNetworkGatewayName,
          input.body
        )
    ),
    mk(
      "gateways_list",
      "Gets all virtual network gateways by resource group.",
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways",
      "VirtualNetworkGateways_List",
      rgInput,
      (input): Promise<ApiResult<VirtualNetworkGatewayListResult>> =>
        client.listVirtualNetworkGateways(input.subscriptionId, input.resourceGroupName)
    ),
    mk(
      "gateways_delete",
      "Deletes the specified virtual network gateway.",
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}",
      "VirtualNetworkGateways_Delete",
      gatewayInput,
      (input): Promise<ApiResult<void>> =>
        client.deleteVirtualNetworkGateway(
          input.subscriptionId,
          input.resourceGroupName,
          input.virtualNetworkGatewayName
        )
    ),
    mk(
      "gateways_get",
      "Gets the specified virtual network gateway by resource group.",
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}",
      "VirtualNetworkGateways_Get",
      gatewayInput,
      (input): Promise<ApiResult<VirtualNetworkGateway>> =>
        client.getVirtualNetworkGateway(
          input.subscriptionId,
          input.resourceGroupName,
          input.virtualNetworkGatewayName
        )
    ),
    mk(
      "gateways_update_tags",
      "Updates the tags of a virtual network gateway.",
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}",
      "VirtualNetworkGateways_UpdateTags",
      gatewayInput.merge(tagsSchema),
      (input): Promise<ApiResult<VirtualNetworkGateway>> => {
        const body: TagsObject = { tags: input.tags };
        return client.updateVirtualNetworkGatewayTags(
          input.subscriptionId,
          input.resourceGroupName,
          input.virtualNetworkGatewayName,
          body
        );
      }
    ),
    mk(
      "gateways_create_or_update",
      "Creates or updates a virtual network gateway in the specified resource group.",
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}",
      "VirtualNetworkGateways_CreateOrUpdate",
      z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkGatewayName: gatewayName,
          body: gatewaySchema.describe("Parameters supplied to create or update the gateway."),
        })
        .strict(),
      (input): Promise<ApiResult<VirtualNetworkGateway>> =>
        client.createOrUpdateVirtualNetworkGateway(
          input.subscriptionId,
          input.resourceGroupName,
          input.virtualNetworkGatewayName,
          input.body
        )
    ),
    mk(
      "gateways_list_connections",
      "Gets all the connections in a virtual network gateway.",
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/connections",
      "VirtualNetworkGateways_ListConnections",
      gatewayInput,
      (input): Promise<ApiResult<VirtualNetworkGatewayListConnectionsResult>> =>
        client.listGatewayConnections(
          input.subscriptionId,
          input.resourceGroupName,
          input.virtualNetworkGatewayName
        )
    ),
    mk(
      "gateways_generate_vpn_client_package",
      "Generates the VPN client package for a P2S client of the virtual network gateway.",
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage",
      "VirtualNetworkGateways_Generatevpnclientpackage",
      z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkGatewayName: gatewayName,
          body: vpnClientParametersSchema.describe("Parameters supplied to the operation."),
        })
        .strict(),
      (input): Promise<ApiResult<string>> =>
        client.generateVpnClientPackage(
          input.subscriptionId,
          input.resourceGroupName,
          input.virtualNetworkGatewayName,
          input.body
        )
    ),
    mk(
      "gateways_generate_vpn_profile",
      "Generates the VPN profile for a P2S client of the virtual network gateway.",
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnprofile",
      "VirtualNetworkGateways_GenerateVpnProfile",
      z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkGatewayName: gatewayName,
          body: vpnClientParametersSchema.describe("Parameters supplied to the operation."),
        })
        .strict(),
      (input): Promise<ApiResult<string>> =>
        client.generateVpnProfile(
          input.subscriptionId,
          input.resourceGroupName,
          input.virtualNetworkGatewayName,
          input.body
        )
    ),
    mk(
      "gateways_get_advertised_routes",
      "Retrieves the routes the virtual network gateway is advertising to the specified peer.",
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getAdvertisedRoutes",
      "VirtualNetworkGateways_GetAdvertisedRoutes",
      gatewayInput.merge(
        z.object({ peer: identifier.describe("The IP address of the peer.") })
      ),
      (input): Promise<ApiResult<GatewayRouteListResult>> =>
        client.getAdvertisedRoutes(
          input.subscriptionId,
          input.resourceGroupName,
          input.virtualNetworkGatewayName,
          input.peer
        )
    ),
    mk(
      "gateways_get_bgp_peer_status",
      "Retrieves the status of all BGP peers of a virtual network gateway.",
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus",
      "VirtualNetworkGateways_GetBgpPeerStatus",
      gatewayInput.merge(
        z.object({ peer: identifier.optional().describe("The IP address of the peer.") })
      ),
      (input): Promise<ApiResult<BgpPeerStatusListResult>> =>
        client.getBgpPeerStatus(
          input.subscriptionId,
          input.resourceGroupName,
          input.virtualNetworkGatewayName,
          input.peer
        )
    ),
    mk(
      "gateways_get_learned_routes",
      "Retrieves the routes the virtual network gateway has learned, including BGP routes.",
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getLearnedRoutes",
      "VirtualNetworkGateways_GetLearnedRoutes",
      gatewayInput,
      (input): Promise<ApiResult<GatewayRouteListResult>> =>
        client.getLearnedRoutes(
          input.subscriptionId,
          input.resourceGroupName,
          input.virtualNetworkGatewayName
        )
    ),
    mk(
      "gateways_get_vpn_client_ipsec_parameters",
      "Retrieves the VPN client IPSec policy of a virtual network gateway.",
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnclientipsecparameters",
      "VirtualNetworkGateways_GetVpnclientIpsecParameters",
      gatewayInput,
      (input): Promise<ApiResult<VpnClientIPsecParameters>> =>
        client.getVpnClientIpsecParameters(
          input.subscriptionId,
          input.resourceGroupName,
          input.virtualNetworkGatewayName
        )
    ),
    mk(
      "gateways_get_vpn_profile_package_url",
      "Gets a pre-generated VPN profile package URL for a P2S client of the gateway.",
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnprofilepackageurl",
      "VirtualNetworkGateways_GetVpnProfilePackageUrl",
      gatewayInput,
      (input): Promise<ApiResult<string>> =>
        client.getVpnProfilePackageUrl(
          input.subscriptionId,
          input.resourceGroupName,
          input.virtualNetworkGatewayName
        )
    ),
    mk(
      "gateways_reset",
      "Resets the primary instance of the virtual network gateway in the specified resource group.",
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/reset",
      "VirtualNetworkGateways_Reset",
      gatewayInput.merge(
        z.object({
          gatewayVip: identifier
            .optional()
            .describe("Virtual network gateway VIP address for active-active gateways."),
        })
      ),
      (input): Promise<ApiResult<VirtualNetworkGateway>> =>
        client.resetVirtualNetworkGateway(
          input.subscriptionId,
          input.resourceGroupName,
          input.virtualNetworkGatewayName,
          input.gatewayVip
        )
    ),
    mk(
      "gateways_reset_vpn_client_shared_key",
      "Resets the VPN client shared key of the virtual network gateway.",
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/resetvpnclientsharedkey",
      "VirtualNetworkGateways_ResetVpnClientSharedKey",
      gatewayInput,
      (input): Promise<ApiResult<void>> =>
        client.resetVpnClientSharedKey(
          input.subscriptionId,
          input.resourceGroupName,
          input.virtualNetworkGatewayName
        )
    ),
    mk(
      "gateways_set_vpn_client_ipsec_parameters",
      "Sets the VPN client IPSec policy of a virtual network gateway.",
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/setvpnclientipsecparameters",
      "VirtualNetworkGateways_SetVpnclientIpsecParameters",
      z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkGatewayName: gatewayName,
          body: vpnClientIpsecParametersSchema.describe("The IPSec parameters to apply."),
        })
        .strict(),
      (input): Promise<ApiResult<VpnClientIPsecParameters>> =>
        client.setVpnClientIpsecParameters(
          input.subscriptionId,
          input.resourceGroupName,
          input.virtualNetworkGatewayName,
          input.body
        )
    ),
    mk(
      "gateways_supported_vpn_devices",
      "Gets an XML representation of the supported VPN devices of a virtual network gateway.",
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/supportedvpndevices",
      "VirtualNetworkGateways_SupportedVpnDevices",
      gatewayInput,
      (input): Promise<ApiResult<string>> =>
        client.listSupportedVpnDevices(
          input.subscriptionId,
          input.resourceGroupName,
          input.virtualNetworkGatewayName
        )
    ),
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

export { emptyInput };
