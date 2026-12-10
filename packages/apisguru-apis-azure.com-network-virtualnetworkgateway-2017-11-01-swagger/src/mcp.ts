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
  type VirtualNetworkGatewayConnectionListEntity,
  type VirtualNetworkGatewayConnectionListResult,
  type VirtualNetworkGatewayListConnectionsResult,
  type VirtualNetworkGatewayListResult,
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

/** Semantic MCP server exposing every operation of the Virtual Network Gateway RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2017-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const NETWORK = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const CONNECTIONS = `${NETWORK}/connections`;
const CONNECTION = `${CONNECTIONS}/{virtualNetworkGatewayConnectionName}`;
const LOCAL_GATEWAYS = `${NETWORK}/localNetworkGateways`;
const LOCAL_GATEWAY = `${LOCAL_GATEWAYS}/{localNetworkGatewayName}`;
const GATEWAYS = `${NETWORK}/virtualNetworkGateways`;
const GATEWAY = `${GATEWAYS}/{virtualNetworkGatewayName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-11-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const connectionNameSchema = z
  .string()
  .min(1)
  .describe("The name of the virtual network gateway connection");

const localGatewayNameSchema = z
  .string()
  .min(1)
  .describe("The name of the local network gateway");

const gatewayNameSchema = z.string().min(1).describe("The name of the virtual network gateway");

const subResourceSchema = z
  .object({ id: z.string().optional().describe("Resource ID") })
  .strict();

const tagsObjectSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags"),
  })
  .strict();

const bgpSettingsSchema = z
  .object({
    asn: z.number().optional().describe("The BGP speaker's ASN"),
    bgpPeeringAddress: z.string().optional().describe("The BGP peering address and BGP identifier"),
    peerWeight: z.number().optional().describe("The weight added to routes learned from this speaker"),
  })
  .strict();

const addressSpaceSchema = z
  .object({
    addressPrefixes: z.array(z.string()).optional().describe("Address blocks in CIDR notation"),
  })
  .strict();

const localNetworkGatewayPropertiesSchema = z
  .object({
    bgpSettings: bgpSettingsSchema.optional(),
    gatewayIpAddress: z.string().optional().describe("IP address of local network gateway"),
    localNetworkAddressSpace: addressSpaceSchema.optional(),
    resourceGuid: z.string().optional().describe("The resource GUID property"),
  })
  .strict();

const localNetworkGatewayBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    etag: z.string().optional().describe("A unique read-only string"),
    properties: localNetworkGatewayPropertiesSchema,
  })
  .strict();

const skuNameEnum = z.enum([
  "Basic",
  "HighPerformance",
  "Standard",
  "UltraPerformance",
  "VpnGw1",
  "VpnGw2",
  "VpnGw3",
]);

const gatewaySkuSchema = z
  .object({
    name: skuNameEnum.optional().describe("Gateway SKU name"),
    tier: skuNameEnum.optional().describe("Gateway SKU tier"),
    capacity: z.number().optional().describe("The capacity"),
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
        publicIPAddress: subResourceSchema.optional(),
        subnet: subResourceSchema.optional(),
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
    vpnClientProtocols: z.array(z.enum(["IkeV2", "SSTP"])).optional(),
  })
  .strict();

const virtualNetworkGatewayPropertiesSchema = z
  .object({
    activeActive: z.boolean().optional().describe("ActiveActive flag"),
    bgpSettings: bgpSettingsSchema.optional(),
    enableBgp: z.boolean().optional(),
    gatewayDefaultSite: subResourceSchema.optional(),
    gatewayType: z.enum(["Vpn", "ExpressRoute"]).optional(),
    ipConfigurations: z.array(gatewayIpConfigurationSchema).optional(),
    resourceGuid: z.string().optional(),
    sku: gatewaySkuSchema.optional(),
    vpnClientConfiguration: vpnClientConfigurationSchema.optional(),
    vpnType: z.enum(["PolicyBased", "RouteBased"]).optional(),
  })
  .strict();

const virtualNetworkGatewayBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    properties: virtualNetworkGatewayPropertiesSchema,
  })
  .strict();

const ipsecPolicySchema = z
  .object({
    dhGroup: z.enum(["None", "DHGroup1", "DHGroup2", "DHGroup14", "DHGroup2048", "ECP256", "ECP384", "DHGroup24"]),
    ikeEncryption: z.enum(["DES", "DES3", "AES128", "AES192", "AES256"]),
    ikeIntegrity: z.enum(["MD5", "SHA1", "SHA256", "SHA384"]),
    ipsecEncryption: z.enum(["None", "DES", "DES3", "AES128", "AES192", "AES256", "GCMAES128", "GCMAES192", "GCMAES256"]),
    ipsecIntegrity: z.enum(["MD5", "SHA1", "SHA256", "GCMAES128", "GCMAES192", "GCMAES256"]),
    pfsGroup: z.enum(["None", "PFS1", "PFS2", "PFS2048", "ECP256", "ECP384", "PFS24"]),
    saDataSizeKilobytes: z.number().describe("IPSec SA payload size in KB"),
    saLifeTimeSeconds: z.number().describe("IPSec SA lifetime in seconds"),
  })
  .strict();

const connectionTypeSchema = z.enum(["IPsec", "Vnet2Vnet", "ExpressRoute", "VPNClient"]);

const connectionPropertiesSchema = z
  .object({
    authorizationKey: z.string().optional(),
    connectionType: connectionTypeSchema,
    enableBgp: z.boolean().optional(),
    ipsecPolicies: z.array(ipsecPolicySchema).optional(),
    localNetworkGateway2: localNetworkGatewayBodySchema.optional(),
    peer: subResourceSchema.optional(),
    resourceGuid: z.string().optional(),
    routingWeight: z.number().optional(),
    sharedKey: z.string().optional(),
    usePolicyBasedTrafficSelectors: z.boolean().optional(),
    virtualNetworkGateway1: virtualNetworkGatewayBodySchema,
    virtualNetworkGateway2: virtualNetworkGatewayBodySchema.optional(),
  })
  .strict();

const connectionBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    properties: connectionPropertiesSchema,
  })
  .strict();

const connectionSharedKeySchema = z
  .object({ value: z.string().describe("The virtual network connection shared key value") })
  .strict();

const connectionResetSharedKeySchema = z
  .object({
    keyLength: z
      .number()
      .int()
      .min(1)
      .max(128)
      .describe("The virtual network connection reset shared key length, between 1 and 128"),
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
    deviceFamily: z.string().optional().describe("The device family for the vpn device"),
    firmwareVersion: z.string().optional().describe("The firmware version for the vpn device"),
    vendor: z.string().optional().describe("The vendor for the vpn device"),
  })
  .strict();

const resourceGroupScopeSchema = z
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

const connectionWithBodySchema = connectionScopeSchema.extend({ body: connectionBodySchema }).strict();
const connectionTagsSchema = connectionScopeSchema.extend({ body: tagsObjectSchema }).strict();
const connectionSharedKeyBodySchema = connectionScopeSchema.extend({ body: connectionSharedKeySchema }).strict();
const connectionResetKeyBodySchema = connectionScopeSchema
  .extend({ body: connectionResetSharedKeySchema })
  .strict();
const connectionScriptBodySchema = connectionScopeSchema
  .extend({ body: vpnDeviceScriptParametersSchema })
  .strict();
const localGatewayWithBodySchema = localGatewayScopeSchema
  .extend({ body: localNetworkGatewayBodySchema })
  .strict();
const localGatewayTagsSchema = localGatewayScopeSchema.extend({ body: tagsObjectSchema }).strict();
const gatewayWithBodySchema = gatewayScopeSchema.extend({ body: virtualNetworkGatewayBodySchema }).strict();
const gatewayTagsSchema = gatewayScopeSchema.extend({ body: tagsObjectSchema }).strict();
const gatewayVpnClientSchema = gatewayScopeSchema.extend({ body: vpnClientParametersSchema }).strict();
const advertisedRoutesSchema = gatewayScopeSchema
  .extend({ peer: z.string().min(1).describe("The IP address of the peer") })
  .strict();
const bgpPeerStatusSchema = gatewayScopeSchema
  .extend({ peer: z.string().optional().describe("The IP address of the peer to retrieve the status of") })
  .strict();
const resetSchema = gatewayScopeSchema
  .extend({
    gatewayVip: z
      .string()
      .optional()
      .describe("Virtual network gateway vip address supplied to the begin reset of the active-active gateway"),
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
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tools: McpTool[] = [
    {
      name: "virtual_network_gateway_connections_list",
      description: `Retrieves all the virtual network gateway connections created in a resource group from GET ${CONNECTIONS}.`,
      method: "GET",
      path: CONNECTIONS,
      operationId: "VirtualNetworkGatewayConnections_List",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, (parsed): Promise<VirtualNetworkGatewayConnectionListResult> =>
          client.virtualNetworkGatewayConnectionsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_network_gateway_connections_delete",
      description: `Deletes the specified virtual network gateway connection from DELETE ${CONNECTION}.`,
      method: "DELETE",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_Delete",
      inputSchema: connectionScopeSchema,
      handler: (input) =>
        run(connectionScopeSchema, input, async (parsed): Promise<undefined> => {
          await client.virtualNetworkGatewayConnectionsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
            apiVersion: parsed.apiVersion,
          });
          return undefined;
        }),
    },
    {
      name: "virtual_network_gateway_connections_get",
      description: `Gets the specified virtual network gateway connection by resource group from GET ${CONNECTION}.`,
      method: "GET",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_Get",
      inputSchema: connectionScopeSchema,
      handler: (input) =>
        run(connectionScopeSchema, input, (parsed): Promise<VirtualNetworkGatewayConnection> =>
          client.virtualNetworkGatewayConnectionsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_network_gateway_connections_update_tags",
      description: `Updates a virtual network gateway connection tags from PATCH ${CONNECTION}.`,
      method: "PATCH",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_UpdateTags",
      inputSchema: connectionTagsSchema,
      handler: (input) =>
        run(connectionTagsSchema, input, (parsed): Promise<VirtualNetworkGatewayConnectionListEntity> =>
          client.virtualNetworkGatewayConnectionsUpdateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "virtual_network_gateway_connections_create_or_update",
      description: `Creates or updates a virtual network gateway connection in the specified resource group from PUT ${CONNECTION}.`,
      method: "PUT",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate",
      inputSchema: connectionWithBodySchema,
      handler: (input) =>
        run(connectionWithBodySchema, input, (parsed): Promise<VirtualNetworkGatewayConnection> =>
          client.virtualNetworkGatewayConnectionsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "virtual_network_gateway_connections_get_shared_key",
      description: `Retrieves the specified virtual network gateway connection shared key from GET ${CONNECTION}/sharedkey.`,
      method: "GET",
      path: `${CONNECTION}/sharedkey`,
      operationId: "VirtualNetworkGatewayConnections_GetSharedKey",
      inputSchema: connectionScopeSchema,
      handler: (input) =>
        run(connectionScopeSchema, input, (parsed): Promise<ConnectionSharedKey> =>
          client.virtualNetworkGatewayConnectionsGetSharedKey({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_network_gateway_connections_set_shared_key",
      description: `Sets the virtual network gateway connection shared key from PUT ${CONNECTION}/sharedkey.`,
      method: "PUT",
      path: `${CONNECTION}/sharedkey`,
      operationId: "VirtualNetworkGatewayConnections_SetSharedKey",
      inputSchema: connectionSharedKeyBodySchema,
      handler: (input) =>
        run(connectionSharedKeyBodySchema, input, (parsed): Promise<ConnectionSharedKey> =>
          client.virtualNetworkGatewayConnectionsSetSharedKey(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "virtual_network_gateway_connections_reset_shared_key",
      description: `Resets the virtual network gateway connection shared key from POST ${CONNECTION}/sharedkey/reset.`,
      method: "POST",
      path: `${CONNECTION}/sharedkey/reset`,
      operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
      inputSchema: connectionResetKeyBodySchema,
      handler: (input) =>
        run(connectionResetKeyBodySchema, input, (parsed): Promise<ConnectionResetSharedKey> =>
          client.virtualNetworkGatewayConnectionsResetSharedKey(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "virtual_network_gateways_vpn_device_configuration_script",
      description: `Gets an xml format representation for a vpn device configuration script from POST ${CONNECTION}/vpndeviceconfigurationscript.`,
      method: "POST",
      path: `${CONNECTION}/vpndeviceconfigurationscript`,
      operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript",
      inputSchema: connectionScriptBodySchema,
      handler: (input) =>
        run(connectionScriptBodySchema, input, (parsed): Promise<string> =>
          client.virtualNetworkGatewaysVpnDeviceConfigurationScript(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as VpnDeviceScriptParameters
          )
        ),
    },
    {
      name: "local_network_gateways_list",
      description: `Gets all the local network gateways in a resource group from GET ${LOCAL_GATEWAYS}.`,
      method: "GET",
      path: LOCAL_GATEWAYS,
      operationId: "LocalNetworkGateways_List",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, (parsed): Promise<LocalNetworkGatewayListResult> =>
          client.localNetworkGatewaysList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "local_network_gateways_delete",
      description: `Deletes the specified local network gateway from DELETE ${LOCAL_GATEWAY}.`,
      method: "DELETE",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_Delete",
      inputSchema: localGatewayScopeSchema,
      handler: (input) =>
        run(localGatewayScopeSchema, input, async (parsed): Promise<undefined> => {
          await client.localNetworkGatewaysDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            localNetworkGatewayName: parsed.localNetworkGatewayName,
            apiVersion: parsed.apiVersion,
          });
          return undefined;
        }),
    },
    {
      name: "local_network_gateways_get",
      description: `Gets the specified local network gateway in a resource group from GET ${LOCAL_GATEWAY}.`,
      method: "GET",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_Get",
      inputSchema: localGatewayScopeSchema,
      handler: (input) =>
        run(localGatewayScopeSchema, input, (parsed): Promise<LocalNetworkGateway> =>
          client.localNetworkGatewaysGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            localNetworkGatewayName: parsed.localNetworkGatewayName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "local_network_gateways_update_tags",
      description: `Updates a local network gateway tags from PATCH ${LOCAL_GATEWAY}.`,
      method: "PATCH",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_UpdateTags",
      inputSchema: localGatewayTagsSchema,
      handler: (input) =>
        run(localGatewayTagsSchema, input, (parsed): Promise<LocalNetworkGateway> =>
          client.localNetworkGatewaysUpdateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              localNetworkGatewayName: parsed.localNetworkGatewayName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "local_network_gateways_create_or_update",
      description: `Creates or updates a local network gateway in the specified resource group from PUT ${LOCAL_GATEWAY}.`,
      method: "PUT",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_CreateOrUpdate",
      inputSchema: localGatewayWithBodySchema,
      handler: (input) =>
        run(localGatewayWithBodySchema, input, (parsed): Promise<LocalNetworkGateway> =>
          client.localNetworkGatewaysCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              localNetworkGatewayName: parsed.localNetworkGatewayName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "virtual_network_gateways_list",
      description: `Gets all virtual network gateways by resource group from GET ${GATEWAYS}.`,
      method: "GET",
      path: GATEWAYS,
      operationId: "VirtualNetworkGateways_List",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, (parsed): Promise<VirtualNetworkGatewayListResult> =>
          client.virtualNetworkGatewaysList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_network_gateways_delete",
      description: `Deletes the specified virtual network gateway from DELETE ${GATEWAY}.`,
      method: "DELETE",
      path: GATEWAY,
      operationId: "VirtualNetworkGateways_Delete",
      inputSchema: gatewayScopeSchema,
      handler: (input) =>
        run(gatewayScopeSchema, input, async (parsed): Promise<undefined> => {
          await client.virtualNetworkGatewaysDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            apiVersion: parsed.apiVersion,
          });
          return undefined;
        }),
    },
    {
      name: "virtual_network_gateways_get",
      description: `Gets the specified virtual network gateway by resource group from GET ${GATEWAY}.`,
      method: "GET",
      path: GATEWAY,
      operationId: "VirtualNetworkGateways_Get",
      inputSchema: gatewayScopeSchema,
      handler: (input) =>
        run(gatewayScopeSchema, input, (parsed): Promise<VirtualNetworkGateway> =>
          client.virtualNetworkGatewaysGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_network_gateways_update_tags",
      description: `Updates a virtual network gateway tags from PATCH ${GATEWAY}.`,
      method: "PATCH",
      path: GATEWAY,
      operationId: "VirtualNetworkGateways_UpdateTags",
      inputSchema: gatewayTagsSchema,
      handler: (input) =>
        run(gatewayTagsSchema, input, (parsed): Promise<VirtualNetworkGateway> =>
          client.virtualNetworkGatewaysUpdateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "virtual_network_gateways_create_or_update",
      description: `Creates or updates a virtual network gateway in the specified resource group from PUT ${GATEWAY}.`,
      method: "PUT",
      path: GATEWAY,
      operationId: "VirtualNetworkGateways_CreateOrUpdate",
      inputSchema: gatewayWithBodySchema,
      handler: (input) =>
        run(gatewayWithBodySchema, input, (parsed): Promise<VirtualNetworkGateway> =>
          client.virtualNetworkGatewaysCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "virtual_network_gateways_list_connections",
      description: `Gets all the connections in a virtual network gateway from GET ${GATEWAY}/connections.`,
      method: "GET",
      path: `${GATEWAY}/connections`,
      operationId: "VirtualNetworkGateways_ListConnections",
      inputSchema: gatewayScopeSchema,
      handler: (input) =>
        run(gatewayScopeSchema, input, (parsed): Promise<VirtualNetworkGatewayListConnectionsResult> =>
          client.virtualNetworkGatewaysListConnections({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_network_gateways_generatevpnclientpackage",
      description: `Generates VPN client package for P2S client of the virtual network gateway from POST ${GATEWAY}/generatevpnclientpackage.`,
      method: "POST",
      path: `${GATEWAY}/generatevpnclientpackage`,
      operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
      inputSchema: gatewayVpnClientSchema,
      handler: (input) =>
        run(gatewayVpnClientSchema, input, (parsed): Promise<string> =>
          client.virtualNetworkGatewaysGeneratevpnclientpackage(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as VpnClientParameters
          )
        ),
    },
    {
      name: "virtual_network_gateways_generate_vpn_profile",
      description: `Generates VPN profile for P2S client of the virtual network gateway from POST ${GATEWAY}/generatevpnprofile.`,
      method: "POST",
      path: `${GATEWAY}/generatevpnprofile`,
      operationId: "VirtualNetworkGateways_GenerateVpnProfile",
      inputSchema: gatewayVpnClientSchema,
      handler: (input) =>
        run(gatewayVpnClientSchema, input, (parsed): Promise<string> =>
          client.virtualNetworkGatewaysGenerateVpnProfile(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as VpnClientParameters
          )
        ),
    },
    {
      name: "virtual_network_gateways_get_advertised_routes",
      description: `Retrieves the routes the virtual network gateway is advertising to the specified peer from POST ${GATEWAY}/getAdvertisedRoutes.`,
      method: "POST",
      path: `${GATEWAY}/getAdvertisedRoutes`,
      operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
      inputSchema: advertisedRoutesSchema,
      handler: (input) =>
        run(advertisedRoutesSchema, input, (parsed): Promise<GatewayRouteListResult> =>
          client.virtualNetworkGatewaysGetAdvertisedRoutes({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            peer: parsed.peer,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_network_gateways_get_bgp_peer_status",
      description: `Retrieves the status of all BGP peers from POST ${GATEWAY}/getBgpPeerStatus.`,
      method: "POST",
      path: `${GATEWAY}/getBgpPeerStatus`,
      operationId: "VirtualNetworkGateways_GetBgpPeerStatus",
      inputSchema: bgpPeerStatusSchema,
      handler: (input) =>
        run(bgpPeerStatusSchema, input, (parsed): Promise<BgpPeerStatusListResult> =>
          client.virtualNetworkGatewaysGetBgpPeerStatus({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            peer: parsed.peer,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_network_gateways_get_learned_routes",
      description: `Retrieves the routes the virtual network gateway has learned from POST ${GATEWAY}/getLearnedRoutes.`,
      method: "POST",
      path: `${GATEWAY}/getLearnedRoutes`,
      operationId: "VirtualNetworkGateways_GetLearnedRoutes",
      inputSchema: gatewayScopeSchema,
      handler: (input) =>
        run(gatewayScopeSchema, input, (parsed): Promise<GatewayRouteListResult> =>
          client.virtualNetworkGatewaysGetLearnedRoutes({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_network_gateways_get_vpn_profile_package_url",
      description: `Gets pre-generated VPN profile for P2S client of the virtual network gateway from POST ${GATEWAY}/getvpnprofilepackageurl.`,
      method: "POST",
      path: `${GATEWAY}/getvpnprofilepackageurl`,
      operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl",
      inputSchema: gatewayScopeSchema,
      handler: (input) =>
        run(gatewayScopeSchema, input, (parsed): Promise<string> =>
          client.virtualNetworkGatewaysGetVpnProfilePackageUrl({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_network_gateways_reset",
      description: `Resets the primary of the virtual network gateway in the specified resource group from POST ${GATEWAY}/reset.`,
      method: "POST",
      path: `${GATEWAY}/reset`,
      operationId: "VirtualNetworkGateways_Reset",
      inputSchema: resetSchema,
      handler: (input) =>
        run(resetSchema, input, (parsed): Promise<VirtualNetworkGateway> =>
          client.virtualNetworkGatewaysReset({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            gatewayVip: parsed.gatewayVip,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_network_gateways_supported_vpn_devices",
      description: `Gets a xml format representation for supported vpn devices from POST ${GATEWAY}/supportedvpndevices.`,
      method: "POST",
      path: `${GATEWAY}/supportedvpndevices`,
      operationId: "VirtualNetworkGateways_SupportedVpnDevices",
      inputSchema: gatewayScopeSchema,
      handler: (input) =>
        run(gatewayScopeSchema, input, (parsed): Promise<string> =>
          client.virtualNetworkGatewaysSupportedVpnDevices({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
  ];
  return tools;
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
