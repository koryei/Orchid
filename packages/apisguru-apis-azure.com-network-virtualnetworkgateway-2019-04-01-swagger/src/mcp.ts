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
  type TagsObject,
  type VirtualNetworkGateway,
  type VirtualNetworkGatewayConnection,
  type VirtualNetworkGatewayConnectionListResult,
  type VirtualNetworkGatewayListConnectionsResult,
  type VirtualNetworkGatewayListResult,
  type VpnClientConnectionHealthDetailListResult,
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

/** Semantic MCP server exposing every operation of the Azure Network Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const NETWORK = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const CONNECTION = `${NETWORK}/connections/{virtualNetworkGatewayConnectionName}`;
const LOCAL_GATEWAY = `${NETWORK}/localNetworkGateways/{localNetworkGatewayName}`;
const VPN_GATEWAY = `${NETWORK}/virtualNetworkGateways/{virtualNetworkGatewayName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-04-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const connectionNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The name of the virtual network gateway connection");

const localGatewayNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The name of the local network gateway");

const vpnGatewayNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The name of the virtual network gateway");

const subResourceSchema = z
  .object({
    id: z.string().min(1).optional().describe("Resource ID"),
  })
  .strict();

const tagsRecordSchema = z.record(z.string()).describe("Resource tags");

const tagsObjectSchema = z
  .object({
    tags: tagsRecordSchema.optional(),
  })
  .strict();

const connectionSharedKeySchema = z
  .object({
    id: z.string().min(1).optional(),
    value: z.string().min(1).describe("The virtual network connection shared key value"),
  })
  .strict();

const connectionResetSharedKeySchema = z
  .object({
    keyLength: z
      .number()
      .int()
      .min(1)
      .max(128)
      .describe("The virtual network connection reset shared key length, should between 1 and 128"),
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
    deviceFamily: z.string().min(1).optional(),
    firmwareVersion: z.string().min(1).optional(),
    vendor: z.string().min(1).optional(),
  })
  .strict();

const ipsecPolicySchema = z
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

const vpnClientIPsecParametersSchema = ipsecPolicySchema;

const addressSpaceSchema = z
  .object({
    addressPrefixes: z.array(z.string()).optional(),
  })
  .strict();

const bgpSettingsSchema = z
  .object({
    asn: z.number().int().optional(),
    bgpPeeringAddress: z.string().optional(),
    peerWeight: z.number().int().optional(),
  })
  .strict();

const localNetworkGatewaySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    tags: tagsRecordSchema.optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        bgpSettings: bgpSettingsSchema.optional(),
        gatewayIpAddress: z.string().optional(),
        localNetworkAddressSpace: addressSpaceSchema.optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
      })
      .strict(),
  })
  .strict();

const virtualNetworkGatewaySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    tags: tagsRecordSchema.optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        activeActive: z.boolean().optional(),
        bgpSettings: bgpSettingsSchema.optional(),
        customRoutes: addressSpaceSchema.optional(),
        enableBgp: z.boolean().optional(),
        gatewayDefaultSite: subResourceSchema.optional(),
        gatewayType: z.enum(["Vpn", "ExpressRoute"]).optional(),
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
                    publicIPAddress: subResourceSchema.optional(),
                    subnet: subResourceSchema.optional(),
                  })
                  .strict()
                  .optional(),
              })
              .strict()
          )
          .optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
        sku: z
          .object({
            capacity: z.number().int().optional(),
            name: z.string().optional(),
            tier: z.string().optional(),
          })
          .strict()
          .optional(),
        vpnType: z.enum(["PolicyBased", "RouteBased"]).optional(),
      })
      .strict(),
  })
  .strict();

const virtualNetworkGatewayConnectionSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    tags: tagsRecordSchema.optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        authorizationKey: z.string().optional(),
        connectionProtocol: z.enum(["IKEv2", "IKEv1"]).optional(),
        connectionType: z.string().min(1),
        enableBgp: z.boolean().optional(),
        expressRouteGatewayBypass: z.boolean().optional(),
        ipsecPolicies: z.array(ipsecPolicySchema).optional(),
        localNetworkGateway2: localNetworkGatewaySchema.optional(),
        peer: subResourceSchema.optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
        routingWeight: z.number().int().optional(),
        sharedKey: z.string().optional(),
        usePolicyBasedTrafficSelectors: z.boolean().optional(),
        virtualNetworkGateway1: virtualNetworkGatewaySchema,
        virtualNetworkGateway2: virtualNetworkGatewaySchema.optional(),
      })
      .strict(),
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayConnectionName: connectionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const localGatewaySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    localNetworkGatewayName: localGatewayNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const vpnGatewaySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayName: vpnGatewayNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionTagsSchema = connectionSchema
  .extend({ parameters: tagsObjectSchema })
  .strict();

const connectionBodySchema = connectionSchema
  .extend({ connection: virtualNetworkGatewayConnectionSchema })
  .strict();

const connectionSharedKeyBodySchema = connectionSchema
  .extend({ parameters: connectionSharedKeySchema })
  .strict();

const connectionResetSharedKeyBodySchema = connectionSchema
  .extend({ parameters: connectionResetSharedKeySchema })
  .strict();

const vpnDeviceScriptBodySchema = connectionSchema
  .extend({ parameters: vpnDeviceScriptParametersSchema })
  .strict();

const localGatewayTagsSchema = localGatewaySchema
  .extend({ parameters: tagsObjectSchema })
  .strict();

const localGatewayBodySchema = localGatewaySchema
  .extend({ localNetworkGateway: localNetworkGatewaySchema })
  .strict();

const vpnGatewayTagsSchema = vpnGatewaySchema
  .extend({ parameters: tagsObjectSchema })
  .strict();

const vpnGatewayBodySchema = vpnGatewaySchema
  .extend({ virtualNetworkGateway: virtualNetworkGatewaySchema })
  .strict();

const vpnClientParametersBodySchema = vpnGatewaySchema
  .extend({ parameters: vpnClientParametersSchema })
  .strict();

const vpnClientIPsecBodySchema = vpnGatewaySchema
  .extend({ parameters: vpnClientIPsecParametersSchema })
  .strict();

const advertisedRoutesSchema = vpnGatewaySchema
  .extend({ peer: z.string().min(1).describe("The IP address of the peer") })
  .strict();

const bgpPeerStatusSchema = vpnGatewaySchema
  .extend({ peer: z.string().min(1).optional().describe("The IP address of the peer to retrieve the status of") })
  .strict();

const resetGatewaySchema = vpnGatewaySchema
  .extend({ gatewayVip: z.string().min(1).optional().describe("Virtual network gateway vip address") })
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "virtual_network_gateway_connections_list",
      description: "Retrieves all the virtual network gateway connections created in a resource group.",
      method: "GET",
      path: `${NETWORK}/connections`,
      operationId: "VirtualNetworkGatewayConnections_List",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<VirtualNetworkGatewayConnectionListResult> =>
          client.listConnections(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "virtual_network_gateway_connections_delete",
      description: "Deletes the specified virtual network Gateway connection (long running operation).",
      method: "DELETE",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_Delete",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<null> => {
          await client.deleteConnection(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "virtual_network_gateway_connections_get",
      description: "Gets the specified virtual network gateway connection by resource group.",
      method: "GET",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_Get",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<VirtualNetworkGatewayConnection> =>
          client.getConnection(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateway_connections_update_tags",
      description: "Updates a virtual network gateway connection tags (long running operation).",
      method: "PATCH",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_UpdateTags",
      inputSchema: connectionTagsSchema,
      handler: (input) =>
        run(connectionTagsSchema, input, async (parsed): Promise<VirtualNetworkGatewayConnection> => {
          const parameters: TagsObject = parsed.parameters;
          return client.updateConnectionTags(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
            },
            parameters,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "virtual_network_gateway_connections_create_or_update",
      description: "Creates or updates a virtual network gateway connection in the specified resource group (long running operation).",
      method: "PUT",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate",
      inputSchema: connectionBodySchema,
      handler: (input) =>
        run(connectionBodySchema, input, async (parsed): Promise<VirtualNetworkGatewayConnection> => {
          const body = parsed.connection as unknown as VirtualNetworkGatewayConnection;
          return client.createOrUpdateConnection(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "virtual_network_gateway_connections_get_shared_key",
      description: "Retrieves the shared key of the specified virtual network gateway connection.",
      method: "GET",
      path: `${CONNECTION}/sharedkey`,
      operationId: "VirtualNetworkGatewayConnections_GetSharedKey",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<ConnectionSharedKey> =>
          client.getConnectionSharedKey(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateway_connections_set_shared_key",
      description: "Sets the shared key of the specified virtual network gateway connection (long running operation).",
      method: "PUT",
      path: `${CONNECTION}/sharedkey`,
      operationId: "VirtualNetworkGatewayConnections_SetSharedKey",
      inputSchema: connectionSharedKeyBodySchema,
      handler: (input) =>
        run(connectionSharedKeyBodySchema, input, async (parsed): Promise<ConnectionSharedKey> => {
          const parameters: ConnectionSharedKey = parsed.parameters;
          return client.setConnectionSharedKey(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
            },
            parameters,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "virtual_network_gateway_connections_reset_shared_key",
      description: "Resets the shared key of the specified virtual network gateway connection (long running operation).",
      method: "POST",
      path: `${CONNECTION}/sharedkey/reset`,
      operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
      inputSchema: connectionResetSharedKeyBodySchema,
      handler: (input) =>
        run(connectionResetSharedKeyBodySchema, input, async (parsed): Promise<ConnectionResetSharedKey> => {
          const parameters: ConnectionResetSharedKey = parsed.parameters;
          return client.resetConnectionSharedKey(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
            },
            parameters,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "virtual_network_gateways_vpn_device_configuration_script",
      description: "Gets an XML representation of the VPN device configuration script.",
      method: "POST",
      path: `${CONNECTION}/vpndeviceconfigurationscript`,
      operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript",
      inputSchema: vpnDeviceScriptBodySchema,
      handler: (input) =>
        run(vpnDeviceScriptBodySchema, input, async (parsed): Promise<string> => {
          const parameters: VpnDeviceScriptParameters = parsed.parameters;
          return client.vpnDeviceConfigurationScript(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
            },
            parameters,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "local_network_gateways_list",
      description: "Gets all the local network gateways in a resource group.",
      method: "GET",
      path: `${NETWORK}/localNetworkGateways`,
      operationId: "LocalNetworkGateways_List",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<LocalNetworkGatewayListResult> =>
          client.listLocalNetworkGateways(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "local_network_gateways_delete",
      description: "Deletes the specified local network gateway (long running operation).",
      method: "DELETE",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_Delete",
      inputSchema: localGatewaySchema,
      handler: (input) =>
        run(localGatewaySchema, input, async (parsed): Promise<null> => {
          await client.deleteLocalNetworkGateway(
            {
              resourceGroupName: parsed.resourceGroupName,
              localNetworkGatewayName: parsed.localNetworkGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "local_network_gateways_get",
      description: "Gets the specified local network gateway in a resource group.",
      method: "GET",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_Get",
      inputSchema: localGatewaySchema,
      handler: (input) =>
        run(localGatewaySchema, input, async (parsed): Promise<LocalNetworkGateway> =>
          client.getLocalNetworkGateway(
            {
              resourceGroupName: parsed.resourceGroupName,
              localNetworkGatewayName: parsed.localNetworkGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "local_network_gateways_update_tags",
      description: "Updates a local network gateway tags (long running operation).",
      method: "PATCH",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_UpdateTags",
      inputSchema: localGatewayTagsSchema,
      handler: (input) =>
        run(localGatewayTagsSchema, input, async (parsed): Promise<LocalNetworkGateway> => {
          const parameters: TagsObject = parsed.parameters;
          return client.updateLocalNetworkGatewayTags(
            {
              resourceGroupName: parsed.resourceGroupName,
              localNetworkGatewayName: parsed.localNetworkGatewayName,
            },
            parameters,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "local_network_gateways_create_or_update",
      description: "Creates or updates a local network gateway in the specified resource group (long running operation).",
      method: "PUT",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_CreateOrUpdate",
      inputSchema: localGatewayBodySchema,
      handler: (input) =>
        run(localGatewayBodySchema, input, async (parsed): Promise<LocalNetworkGateway> => {
          const body = parsed.localNetworkGateway as unknown as LocalNetworkGateway;
          return client.createOrUpdateLocalNetworkGateway(
            {
              resourceGroupName: parsed.resourceGroupName,
              localNetworkGatewayName: parsed.localNetworkGatewayName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "virtual_network_gateways_list",
      description: "Gets all virtual network gateways by resource group.",
      method: "GET",
      path: `${NETWORK}/virtualNetworkGateways`,
      operationId: "VirtualNetworkGateways_List",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<VirtualNetworkGatewayListResult> =>
          client.listVirtualNetworkGateways(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "virtual_network_gateways_delete",
      description: "Deletes the specified virtual network gateway (long running operation).",
      method: "DELETE",
      path: VPN_GATEWAY,
      operationId: "VirtualNetworkGateways_Delete",
      inputSchema: vpnGatewaySchema,
      handler: (input) =>
        run(vpnGatewaySchema, input, async (parsed): Promise<null> => {
          await client.deleteVirtualNetworkGateway(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "virtual_network_gateways_get",
      description: "Gets the specified virtual network gateway by resource group.",
      method: "GET",
      path: VPN_GATEWAY,
      operationId: "VirtualNetworkGateways_Get",
      inputSchema: vpnGatewaySchema,
      handler: (input) =>
        run(vpnGatewaySchema, input, async (parsed): Promise<VirtualNetworkGateway> =>
          client.getVirtualNetworkGateway(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateways_update_tags",
      description: "Updates a virtual network gateway tags (long running operation).",
      method: "PATCH",
      path: VPN_GATEWAY,
      operationId: "VirtualNetworkGateways_UpdateTags",
      inputSchema: vpnGatewayTagsSchema,
      handler: (input) =>
        run(vpnGatewayTagsSchema, input, async (parsed): Promise<VirtualNetworkGateway> => {
          const parameters: TagsObject = parsed.parameters;
          return client.updateVirtualNetworkGatewayTags(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            parameters,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "virtual_network_gateways_create_or_update",
      description: "Creates or updates a virtual network gateway in the specified resource group (long running operation).",
      method: "PUT",
      path: VPN_GATEWAY,
      operationId: "VirtualNetworkGateways_CreateOrUpdate",
      inputSchema: vpnGatewayBodySchema,
      handler: (input) =>
        run(vpnGatewayBodySchema, input, async (parsed): Promise<VirtualNetworkGateway> => {
          const body = parsed.virtualNetworkGateway as unknown as VirtualNetworkGateway;
          return client.createOrUpdateVirtualNetworkGateway(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "virtual_network_gateways_list_connections",
      description: "Gets all the connections in a virtual network gateway.",
      method: "GET",
      path: `${VPN_GATEWAY}/connections`,
      operationId: "VirtualNetworkGateways_ListConnections",
      inputSchema: vpnGatewaySchema,
      handler: (input) =>
        run(vpnGatewaySchema, input, async (parsed): Promise<VirtualNetworkGatewayListConnectionsResult> =>
          client.listVirtualNetworkGatewayConnections(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateways_generatevpnclientpackage",
      description: "Generates a VPN client package for the P2S client of the virtual network gateway (long running operation).",
      method: "POST",
      path: `${VPN_GATEWAY}/generatevpnclientpackage`,
      operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
      inputSchema: vpnClientParametersBodySchema,
      handler: (input) =>
        run(vpnClientParametersBodySchema, input, async (parsed): Promise<string> => {
          const parameters: VpnClientParameters = parsed.parameters;
          return client.generateVpnClientPackage(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            parameters,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "virtual_network_gateways_generate_vpn_profile",
      description: "Generates a VPN profile for the P2S client of the virtual network gateway (long running operation).",
      method: "POST",
      path: `${VPN_GATEWAY}/generatevpnprofile`,
      operationId: "VirtualNetworkGateways_GenerateVpnProfile",
      inputSchema: vpnClientParametersBodySchema,
      handler: (input) =>
        run(vpnClientParametersBodySchema, input, async (parsed): Promise<string> => {
          const parameters: VpnClientParameters = parsed.parameters;
          return client.generateVpnProfile(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            parameters,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "virtual_network_gateways_get_advertised_routes",
      description: "Retrieves the routes the virtual network gateway is advertising to the specified peer (long running operation).",
      method: "POST",
      path: `${VPN_GATEWAY}/getAdvertisedRoutes`,
      operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
      inputSchema: advertisedRoutesSchema,
      handler: (input) =>
        run(advertisedRoutesSchema, input, async (parsed): Promise<GatewayRouteListResult> =>
          client.getAdvertisedRoutes(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            parsed.peer,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateways_get_bgp_peer_status",
      description: "Retrieves the status of all BGP peers of a virtual network gateway (long running operation).",
      method: "POST",
      path: `${VPN_GATEWAY}/getBgpPeerStatus`,
      operationId: "VirtualNetworkGateways_GetBgpPeerStatus",
      inputSchema: bgpPeerStatusSchema,
      handler: (input) =>
        run(bgpPeerStatusSchema, input, async (parsed): Promise<BgpPeerStatusListResult> =>
          client.getBgpPeerStatus(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            parsed.peer,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateways_get_learned_routes",
      description: "Retrieves the routes the virtual network gateway has learned, including BGP peers (long running operation).",
      method: "POST",
      path: `${VPN_GATEWAY}/getLearnedRoutes`,
      operationId: "VirtualNetworkGateways_GetLearnedRoutes",
      inputSchema: vpnGatewaySchema,
      handler: (input) =>
        run(vpnGatewaySchema, input, async (parsed): Promise<GatewayRouteListResult> =>
          client.getLearnedRoutes(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateways_get_vpnclient_connection_health",
      description: "Gets VPN client connection health details per P2S client connection (long running operation).",
      method: "POST",
      path: `${VPN_GATEWAY}/getVpnClientConnectionHealth`,
      operationId: "VirtualNetworkGateways_GetVpnclientConnectionHealth",
      inputSchema: vpnGatewaySchema,
      handler: (input) =>
        run(vpnGatewaySchema, input, async (parsed): Promise<VpnClientConnectionHealthDetailListResult> =>
          client.getVpnClientConnectionHealth(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateways_get_vpnclient_ipsec_parameters",
      description: "Retrieves the vpnclient IPsec policy for the P2S client of the virtual network gateway.",
      method: "POST",
      path: `${VPN_GATEWAY}/getvpnclientipsecparameters`,
      operationId: "VirtualNetworkGateways_GetVpnclientIpsecParameters",
      inputSchema: vpnGatewaySchema,
      handler: (input) =>
        run(vpnGatewaySchema, input, async (parsed): Promise<VpnClientIPsecParameters> =>
          client.getVpnClientIpsecParameters(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateways_get_vpn_profile_package_url",
      description: "Gets a pre-generated VPN profile for the P2S client of the virtual network gateway (long running operation).",
      method: "POST",
      path: `${VPN_GATEWAY}/getvpnprofilepackageurl`,
      operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl",
      inputSchema: vpnGatewaySchema,
      handler: (input) =>
        run(vpnGatewaySchema, input, async (parsed): Promise<string> =>
          client.getVpnProfilePackageUrl(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateways_reset",
      description: "Resets the primary instance of the virtual network gateway (long running operation).",
      method: "POST",
      path: `${VPN_GATEWAY}/reset`,
      operationId: "VirtualNetworkGateways_Reset",
      inputSchema: resetGatewaySchema,
      handler: (input) =>
        run(resetGatewaySchema, input, async (parsed): Promise<VirtualNetworkGateway> =>
          client.resetVirtualNetworkGateway(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            parsed.gatewayVip,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateways_reset_vpn_client_shared_key",
      description: "Resets the VPN client shared key of the virtual network gateway (long running operation).",
      method: "POST",
      path: `${VPN_GATEWAY}/resetvpnclientsharedkey`,
      operationId: "VirtualNetworkGateways_ResetVpnClientSharedKey",
      inputSchema: vpnGatewaySchema,
      handler: (input) =>
        run(vpnGatewaySchema, input, async (parsed): Promise<null> => {
          await client.resetVpnClientSharedKey(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "virtual_network_gateways_set_vpnclient_ipsec_parameters",
      description: "Sets the vpnclient IPsec policy for the P2S client of the virtual network gateway (long running operation).",
      method: "POST",
      path: `${VPN_GATEWAY}/setvpnclientipsecparameters`,
      operationId: "VirtualNetworkGateways_SetVpnclientIpsecParameters",
      inputSchema: vpnClientIPsecBodySchema,
      handler: (input) =>
        run(vpnClientIPsecBodySchema, input, async (parsed): Promise<VpnClientIPsecParameters> => {
          const parameters: VpnClientIPsecParameters = parsed.parameters;
          return client.setVpnClientIpsecParameters(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            parameters,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "virtual_network_gateways_supported_vpn_devices",
      description: "Gets an XML representation of the supported VPN devices.",
      method: "POST",
      path: `${VPN_GATEWAY}/supportedvpndevices`,
      operationId: "VirtualNetworkGateways_SupportedVpnDevices",
      inputSchema: vpnGatewaySchema,
      handler: (input) =>
        run(vpnGatewaySchema, input, async (parsed): Promise<string> =>
          client.supportedVpnDevices(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            { apiVersion: parsed.apiVersion }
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
