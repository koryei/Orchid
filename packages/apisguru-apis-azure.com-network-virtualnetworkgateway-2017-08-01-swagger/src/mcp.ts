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
  type VpnClientParameters,
} from "./client";
import { assertSafeJsonPayload } from "./security";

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

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2017-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const CONNECTIONS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections";
const CONNECTION_BASE = `${CONNECTIONS_BASE}/{virtualNetworkGatewayConnectionName}`;
const LOCAL_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways";
const LOCAL_ITEM = `${LOCAL_BASE}/{localNetworkGatewayName}`;
const GATEWAY_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways";
const GATEWAY_ITEM = `${GATEWAY_BASE}/{virtualNetworkGatewayName}`;

/**
 * Azure resource names: word characters, dash, dot and parentheses only.
 *
 * The negative lookahead rejects `..`, so a name can never traverse upwards.
 */
const RESOURCE_NAME_PATTERN = /^(?!.*\.\.)[-\w.()]+$/;
const MAX_NAME_LENGTH = 256;
const MAX_BODY_STRING = 4_096;
const MAX_ARRAY_ITEMS = 256;

const safeResourceName = (max: number, description: string): z.ZodString =>
  z.string().min(1).max(max).regex(RESOURCE_NAME_PATTERN).describe(description);

const subscriptionIdSchema = safeResourceName(
  MAX_NAME_LENGTH,
  "The subscription credentials which uniquely identify the Microsoft Azure subscription."
);

const resourceGroupNameSchema = safeResourceName(90, "The name of the resource group of the Azure Network resource.");

const connectionNameSchema = safeResourceName(MAX_NAME_LENGTH, "The name of the virtual network gateway connection.");

const localGatewayNameSchema = safeResourceName(MAX_NAME_LENGTH, "The name of the local network gateway.");

const gatewayNameSchema = safeResourceName(MAX_NAME_LENGTH, "The name of the virtual network gateway.");

const peerSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9A-Za-z.:-]+$/)
  .describe("The IP address of the peer BGP speaker.");

const gatewayVipSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9A-Za-z.:-]+$/)
  .optional()
  .describe("Virtual network gateway VIP address used when resetting an active-active gateway.");

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(?:-preview)?$/)
  .optional()
  .describe("Client API version override (defaults to 2017-08-01).");

const boundedString = (): z.ZodString => z.string().max(MAX_BODY_STRING);

const subResourceSchema = z.object({ id: boundedString().optional() }).strict();

const addressSpaceSchema = z
  .object({
    addressPrefixes: z
      .array(z.string().max(64))
      .max(MAX_ARRAY_ITEMS)
      .optional()
      .describe("Address blocks in CIDR notation."),
  })
  .strict();

const bgpSettingsSchema = z
  .object({
    asn: z.number().int().optional().describe("The BGP speaker's ASN."),
    bgpPeeringAddress: z.string().max(64).optional().describe("The BGP peering address and BGP identifier."),
    peerWeight: z.number().int().optional().describe("The weight added to routes learned from this speaker."),
  })
  .strict();

const ipsecPolicySchema = z
  .object({
    saLifeTimeSeconds: z.number().int().describe("Lifetime in seconds for the site to site VPN tunnel."),
    saDataSizeKilobytes: z.number().int().describe("IPSec Security Association payload size in KB."),
    ipsecEncryption: z.string().min(1).max(64),
    ipsecIntegrity: z.string().min(1).max(64),
    ikeEncryption: z.string().min(1).max(64),
    ikeIntegrity: z.string().min(1).max(64),
    dhGroup: z.string().min(1).max(64),
    pfsGroup: z.string().min(1).max(64),
  })
  .strict();

const gatewaySkuSchema = z
  .object({
    name: boundedString().optional(),
    tier: boundedString().optional(),
    capacity: z.number().int().optional(),
  })
  .strict();

const vpnClientConfigurationSchema = z
  .object({
    vpnClientAddressPool: addressSpaceSchema.optional(),
    vpnClientRootCertificates: z
      .array(
        z
          .object({
            id: boundedString().optional(),
            name: boundedString().optional(),
            etag: boundedString().optional(),
            properties: z
              .object({
                publicCertData: boundedString(),
                provisioningState: boundedString().optional(),
              })
              .strict(),
          })
          .strict()
      )
      .max(MAX_ARRAY_ITEMS)
      .optional(),
    vpnClientRevokedCertificates: z
      .array(
        z
          .object({
            id: boundedString().optional(),
            name: boundedString().optional(),
            etag: boundedString().optional(),
            properties: z
              .object({ thumbprint: boundedString().optional(), provisioningState: boundedString().optional() })
              .strict()
              .optional(),
          })
          .strict()
      )
      .max(MAX_ARRAY_ITEMS)
      .optional(),
    vpnClientProtocols: z.array(z.enum(["IkeV2", "SSTP"])).max(16).optional(),
    radiusServerAddress: z.string().max(256).optional(),
    radiusServerSecret: z.string().max(MAX_BODY_STRING).optional(),
  })
  .strict();

const gatewayIpConfigurationSchema = z
  .object({
    id: boundedString().optional(),
    name: boundedString().optional(),
    etag: boundedString().optional(),
    properties: z
      .object({
        privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
        subnet: subResourceSchema.optional(),
        publicIPAddress: subResourceSchema.optional(),
        provisioningState: boundedString().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const gatewayPropertiesSchema = z
  .object({
    ipConfigurations: z.array(gatewayIpConfigurationSchema).max(MAX_ARRAY_ITEMS).optional(),
    gatewayType: z.enum(["Vpn", "ExpressRoute"]).optional(),
    vpnType: z.enum(["PolicyBased", "RouteBased"]).optional(),
    enableBgp: z.boolean().optional(),
    activeActive: z.boolean().optional(),
    gatewayDefaultSite: subResourceSchema.optional(),
    sku: gatewaySkuSchema.optional(),
    vpnClientConfiguration: vpnClientConfigurationSchema.optional(),
    resourceGuid: boundedString().optional(),
    provisioningState: boundedString().optional(),
  })
  .strict();

const gatewayBodySchema = z
  .object({
    id: boundedString().optional(),
    location: boundedString().optional(),
    name: boundedString().optional(),
    type: boundedString().optional(),
    etag: boundedString().optional(),
    tags: z.record(z.string().max(256)).optional(),
    properties: gatewayPropertiesSchema,
  })
  .strict();

const localGatewayPropertiesSchema = z
  .object({
    localNetworkAddressSpace: addressSpaceSchema.optional(),
    gatewayIpAddress: z.string().max(64).optional().describe("IP address of the local network gateway."),
    bgpSettings: bgpSettingsSchema.optional(),
    resourceGuid: boundedString().optional(),
    provisioningState: boundedString().optional(),
  })
  .strict();

const localGatewayBodySchema = z
  .object({
    id: boundedString().optional(),
    location: boundedString().optional(),
    name: boundedString().optional(),
    type: boundedString().optional(),
    etag: boundedString().optional(),
    tags: z.record(z.string().max(256)).optional(),
    properties: localGatewayPropertiesSchema,
  })
  .strict();

const connectionPropertiesSchema = z
  .object({
    authorizationKey: z.string().max(MAX_BODY_STRING).optional(),
    virtualNetworkGateway1: gatewayBodySchema.optional(),
    virtualNetworkGateway2: gatewayBodySchema.optional(),
    localNetworkGateway2: localGatewayBodySchema.optional(),
    connectionType: z.enum(["IPsec", "Vnet2Vnet", "ExpressRoute", "VPNClient"]),
    routingWeight: z.number().int().optional(),
    sharedKey: z.string().max(MAX_BODY_STRING).optional(),
    peer: subResourceSchema.optional(),
    enableBgp: z.boolean().optional(),
    usePolicyBasedTrafficSelectors: z.boolean().optional(),
    ipsecPolicies: z.array(ipsecPolicySchema).max(MAX_ARRAY_ITEMS).optional(),
    connectionStatus: boundedString().optional(),
    ingressBytesTransferred: z.number().int().optional(),
    egressBytesTransferred: z.number().int().optional(),
    resourceGuid: boundedString().optional(),
    provisioningState: boundedString().optional(),
    tunnelConnectionStatus: z
      .array(
        z
          .object({
            tunnel: boundedString().optional(),
            connectionStatus: boundedString().optional(),
            ingressBytesTransferred: z.number().int().optional(),
            egressBytesTransferred: z.number().int().optional(),
            lastConnectionEstablishedUtcTime: boundedString().optional(),
          })
          .strict()
      )
      .max(MAX_ARRAY_ITEMS)
      .optional(),
  })
  .strict();

const connectionBodySchema = z
  .object({
    id: boundedString().optional(),
    location: boundedString().optional(),
    name: boundedString().optional(),
    type: boundedString().optional(),
    etag: boundedString().optional(),
    tags: z.record(z.string().max(256)).optional(),
    properties: connectionPropertiesSchema,
  })
  .strict();

const sharedKeyBodySchema = z
  .object({
    value: z.string().max(512).describe("The virtual network connection shared key value."),
  })
  .strict();

const resetSharedKeyBodySchema = z
  .object({
    keyLength: z.number().int().min(1).max(128).describe("The reset shared key length, between 1 and 128."),
  })
  .strict();

const vpnClientParametersSchema = z
  .object({
    processorArchitecture: z.enum(["Amd64", "X86"]).optional(),
    authenticationMethod: z.enum(["EAPTLS", "EAPMSCHAPv2"]).optional(),
    radiusServerAuthCertificate: boundedString().optional(),
    clientRootCertificates: z.array(boundedString()).max(MAX_ARRAY_ITEMS).optional(),
  })
  .strict();

const rgInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayConnectionName: connectionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayConnectionName: connectionNameSchema,
    body: connectionBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionWithSharedKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayConnectionName: connectionNameSchema,
    body: sharedKeyBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionWithResetKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayConnectionName: connectionNameSchema,
    body: resetSharedKeyBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const localGatewayInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    localNetworkGatewayName: localGatewayNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const localGatewayWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    localNetworkGatewayName: localGatewayNameSchema,
    body: localGatewayBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const gatewayInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayName: gatewayNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const gatewayWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayName: gatewayNameSchema,
    body: gatewayBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const gatewayWithVpnClientParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayName: gatewayNameSchema,
    body: vpnClientParametersSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const gatewayWithPeerSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayName: gatewayNameSchema,
    peer: peerSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const gatewayWithOptionalPeerSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayName: gatewayNameSchema,
    peer: peerSchema.optional(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const gatewayWithVipSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayName: gatewayNameSchema,
    gatewayVip: gatewayVipSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

/**
 * Summarize a Zod failure without echoing user input.
 *
 * Only the schema path and the issue code are reported, so secrets pasted
 * into a rejected field can never be reflected back to the caller.
 */
function summarizeIssues(error: z.ZodError): string {
  return error.issues
    .slice(0, 5)
    .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.code}`)
    .join("; ");
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    return {
      content: [{ type: "text", text: `Invalid tool input: ${summarizeIssues(error)}` }],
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
  try {
    assertSafeJsonPayload(input);
  } catch (error) {
    return errorResult(error);
  }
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
      path: CONNECTIONS_BASE,
      operationId: "VirtualNetworkGatewayConnections_List",
      inputSchema: rgInputSchema,
      handler: (input) =>
        run(rgInputSchema, input, async (parsed): Promise<VirtualNetworkGatewayConnectionListResult> =>
          client.virtualNetworkGatewayConnectionsList(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateway_connections_delete",
      description: "Deletes the specified virtual network gateway connection (long running operation).",
      method: "DELETE",
      path: CONNECTION_BASE,
      operationId: "VirtualNetworkGatewayConnections_Delete",
      inputSchema: connectionInputSchema,
      handler: (input) =>
        run(connectionInputSchema, input, async (parsed): Promise<void> =>
          client.virtualNetworkGatewayConnectionsDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateway_connections_get",
      description: "Gets the specified virtual network gateway connection by resource group.",
      method: "GET",
      path: CONNECTION_BASE,
      operationId: "VirtualNetworkGatewayConnections_Get",
      inputSchema: connectionInputSchema,
      handler: (input) =>
        run(connectionInputSchema, input, async (parsed): Promise<VirtualNetworkGatewayConnection> =>
          client.virtualNetworkGatewayConnectionsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateway_connections_create_or_update",
      description: "Creates or updates a virtual network gateway connection in the specified resource group.",
      method: "PUT",
      path: CONNECTION_BASE,
      operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate",
      inputSchema: connectionWithBodySchema,
      handler: (input) =>
        run(connectionWithBodySchema, input, async (parsed): Promise<VirtualNetworkGatewayConnection> =>
          client.virtualNetworkGatewayConnectionsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
            },
            parsed.body as VirtualNetworkGatewayConnection,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateway_connections_get_shared_key",
      description: "Retrieves the shared key of the specified virtual network gateway connection.",
      method: "GET",
      path: `${CONNECTION_BASE}/sharedkey`,
      operationId: "VirtualNetworkGatewayConnections_GetSharedKey",
      inputSchema: connectionInputSchema,
      handler: (input) =>
        run(connectionInputSchema, input, async (parsed): Promise<ConnectionSharedKey> =>
          client.virtualNetworkGatewayConnectionsGetSharedKey(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateway_connections_set_shared_key",
      description: "Sets the shared key of the specified virtual network gateway connection.",
      method: "PUT",
      path: `${CONNECTION_BASE}/sharedkey`,
      operationId: "VirtualNetworkGatewayConnections_SetSharedKey",
      inputSchema: connectionWithSharedKeySchema,
      handler: (input) =>
        run(connectionWithSharedKeySchema, input, async (parsed): Promise<ConnectionSharedKey> =>
          client.virtualNetworkGatewayConnectionsSetSharedKey(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
            },
            parsed.body,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateway_connections_reset_shared_key",
      description: "Resets the shared key of the specified virtual network gateway connection.",
      method: "POST",
      path: `${CONNECTION_BASE}/sharedkey/reset`,
      operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
      inputSchema: connectionWithResetKeySchema,
      handler: (input) =>
        run(connectionWithResetKeySchema, input, async (parsed): Promise<ConnectionResetSharedKey> =>
          client.virtualNetworkGatewayConnectionsResetSharedKey(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
            },
            parsed.body,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "local_network_gateways_list",
      description: "Gets all the local network gateways in a resource group.",
      method: "GET",
      path: LOCAL_BASE,
      operationId: "LocalNetworkGateways_List",
      inputSchema: rgInputSchema,
      handler: (input) =>
        run(rgInputSchema, input, async (parsed): Promise<LocalNetworkGatewayListResult> =>
          client.localNetworkGatewaysList(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "local_network_gateways_delete",
      description: "Deletes the specified local network gateway (long running operation).",
      method: "DELETE",
      path: LOCAL_ITEM,
      operationId: "LocalNetworkGateways_Delete",
      inputSchema: localGatewayInputSchema,
      handler: (input) =>
        run(localGatewayInputSchema, input, async (parsed): Promise<void> =>
          client.localNetworkGatewaysDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              localNetworkGatewayName: parsed.localNetworkGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "local_network_gateways_get",
      description: "Gets the specified local network gateway in a resource group.",
      method: "GET",
      path: LOCAL_ITEM,
      operationId: "LocalNetworkGateways_Get",
      inputSchema: localGatewayInputSchema,
      handler: (input) =>
        run(localGatewayInputSchema, input, async (parsed): Promise<LocalNetworkGateway> =>
          client.localNetworkGatewaysGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              localNetworkGatewayName: parsed.localNetworkGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "local_network_gateways_create_or_update",
      description: "Creates or updates a local network gateway in the specified resource group.",
      method: "PUT",
      path: LOCAL_ITEM,
      operationId: "LocalNetworkGateways_CreateOrUpdate",
      inputSchema: localGatewayWithBodySchema,
      handler: (input) =>
        run(localGatewayWithBodySchema, input, async (parsed): Promise<LocalNetworkGateway> =>
          client.localNetworkGatewaysCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              localNetworkGatewayName: parsed.localNetworkGatewayName,
            },
            parsed.body as LocalNetworkGateway,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateways_list",
      description: "Gets all virtual network gateways by resource group.",
      method: "GET",
      path: GATEWAY_BASE,
      operationId: "VirtualNetworkGateways_List",
      inputSchema: rgInputSchema,
      handler: (input) =>
        run(rgInputSchema, input, async (parsed): Promise<VirtualNetworkGatewayListResult> =>
          client.virtualNetworkGatewaysList(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateways_delete",
      description: "Deletes the specified virtual network gateway (long running operation).",
      method: "DELETE",
      path: GATEWAY_ITEM,
      operationId: "VirtualNetworkGateways_Delete",
      inputSchema: gatewayInputSchema,
      handler: (input) =>
        run(gatewayInputSchema, input, async (parsed): Promise<void> =>
          client.virtualNetworkGatewaysDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateways_get",
      description: "Gets the specified virtual network gateway by resource group.",
      method: "GET",
      path: GATEWAY_ITEM,
      operationId: "VirtualNetworkGateways_Get",
      inputSchema: gatewayInputSchema,
      handler: (input) =>
        run(gatewayInputSchema, input, async (parsed): Promise<VirtualNetworkGateway> =>
          client.virtualNetworkGatewaysGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateways_create_or_update",
      description: "Creates or updates a virtual network gateway in the specified resource group.",
      method: "PUT",
      path: GATEWAY_ITEM,
      operationId: "VirtualNetworkGateways_CreateOrUpdate",
      inputSchema: gatewayWithBodySchema,
      handler: (input) =>
        run(gatewayWithBodySchema, input, async (parsed): Promise<VirtualNetworkGateway> =>
          client.virtualNetworkGatewaysCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            parsed.body as VirtualNetworkGateway,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateways_list_connections",
      description: "Gets all the connections in a virtual network gateway.",
      method: "GET",
      path: `${GATEWAY_ITEM}/connections`,
      operationId: "VirtualNetworkGateways_ListConnections",
      inputSchema: gatewayInputSchema,
      handler: (input) =>
        run(gatewayInputSchema, input, async (parsed): Promise<VirtualNetworkGatewayListConnectionsResult> =>
          client.virtualNetworkGatewaysListConnections(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateways_generatevpnclientpackage",
      description: "Generates a VPN client package for the P2S client of the virtual network gateway.",
      method: "POST",
      path: `${GATEWAY_ITEM}/generatevpnclientpackage`,
      operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
      inputSchema: gatewayWithVpnClientParamsSchema,
      handler: (input) =>
        run(gatewayWithVpnClientParamsSchema, input, async (parsed): Promise<string> =>
          client.virtualNetworkGatewaysGeneratevpnclientpackage(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            parsed.body as VpnClientParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateways_generate_vpn_profile",
      description: "Generates a VPN profile for the P2S client, used for IKEv2 and radius authentication.",
      method: "POST",
      path: `${GATEWAY_ITEM}/generatevpnprofile`,
      operationId: "VirtualNetworkGateways_GenerateVpnProfile",
      inputSchema: gatewayWithVpnClientParamsSchema,
      handler: (input) =>
        run(gatewayWithVpnClientParamsSchema, input, async (parsed): Promise<string> =>
          client.virtualNetworkGatewaysGenerateVpnProfile(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            parsed.body as VpnClientParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateways_get_advertised_routes",
      description: "Retrieves the routes the virtual network gateway is advertising to the specified peer.",
      method: "POST",
      path: `${GATEWAY_ITEM}/getAdvertisedRoutes`,
      operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
      inputSchema: gatewayWithPeerSchema,
      handler: (input) =>
        run(gatewayWithPeerSchema, input, async (parsed): Promise<GatewayRouteListResult> =>
          client.virtualNetworkGatewaysGetAdvertisedRoutes(
            {
              subscriptionId: parsed.subscriptionId,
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
      description: "Retrieves the status of all BGP peers of the virtual network gateway.",
      method: "POST",
      path: `${GATEWAY_ITEM}/getBgpPeerStatus`,
      operationId: "VirtualNetworkGateways_GetBgpPeerStatus",
      inputSchema: gatewayWithOptionalPeerSchema,
      handler: (input) =>
        run(gatewayWithOptionalPeerSchema, input, async (parsed): Promise<BgpPeerStatusListResult> =>
          client.virtualNetworkGatewaysGetBgpPeerStatus(
            {
              subscriptionId: parsed.subscriptionId,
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
      description: "Retrieves the routes the virtual network gateway has learned, including BGP peers.",
      method: "POST",
      path: `${GATEWAY_ITEM}/getLearnedRoutes`,
      operationId: "VirtualNetworkGateways_GetLearnedRoutes",
      inputSchema: gatewayInputSchema,
      handler: (input) =>
        run(gatewayInputSchema, input, async (parsed): Promise<GatewayRouteListResult> =>
          client.virtualNetworkGatewaysGetLearnedRoutes(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateways_get_vpn_profile_package_url",
      description: "Gets a pre-generated VPN profile package URL for the P2S client of the gateway.",
      method: "POST",
      path: `${GATEWAY_ITEM}/getvpnprofilepackageurl`,
      operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl",
      inputSchema: gatewayInputSchema,
      handler: (input) =>
        run(gatewayInputSchema, input, async (parsed): Promise<string> =>
          client.virtualNetworkGatewaysGetVpnProfilePackageUrl(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_gateways_reset",
      description: "Resets the primary instance of the virtual network gateway in the specified resource group.",
      method: "POST",
      path: `${GATEWAY_ITEM}/reset`,
      operationId: "VirtualNetworkGateways_Reset",
      inputSchema: gatewayWithVipSchema,
      handler: (input) =>
        run(gatewayWithVipSchema, input, async (parsed): Promise<VirtualNetworkGateway> =>
          client.virtualNetworkGatewaysReset(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            parsed.gatewayVip,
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
