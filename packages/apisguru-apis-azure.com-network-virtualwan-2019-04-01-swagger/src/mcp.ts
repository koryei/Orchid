import { z } from "zod";
import {
  ApiError,
  VirtualWanClient,
  redactSecrets,
  type GetVpnSitesConfigurationRequest,
  type HubVirtualNetworkConnection,
  type ListHubVirtualNetworkConnectionsResult,
  type ListP2SVpnGatewaysResult,
  type ListP2SVpnServerConfigurationsResult,
  type ListVirtualHubsResult,
  type ListVirtualWANsResult,
  type ListVpnConnectionsResult,
  type ListVpnGatewaysResult,
  type ListVpnSitesResult,
  type P2SVpnGateway,
  type P2SVpnProfileParameters,
  type P2SVpnServerConfiguration,
  type TagsObject,
  type VirtualHub,
  type VirtualWAN,
  type VirtualWanSecurityProviders,
  type VpnConnection,
  type VpnGateway,
  type VpnProfileResponse,
  type VpnSite,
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

/** Semantic MCP server exposing every operation of the Azure VirtualWAN API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualwan-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";
const MAX_TOOL_TEXT = 64 * 1024;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Bounded, CRLF-free, single-line key schema (anti-ReDoS / anti-injection). */
const keySchema = (label: string): z.ZodType<string> =>
  z
    .string()
    .min(1)
    .max(256)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, `${label} must be an alphanumeric resource identifier`)
    .refine((value) => !/(^|[\\/])\.\.?([\\/]|$)/.test(value), `${label} must not contain path traversal`)
    .describe(`The ${label}.`);

const shortText = (label: string): z.ZodString => z.string().max(4096).describe(label);
const locationSchema = (): z.ZodString =>
  z
    .string()
    .min(1)
    .max(256)
    .regex(/^[A-Za-z0-9][A-Za-z0-9 ()._-]*$/, "resource location must be a plain Azure region name")
    .describe("Resource location.");

const subscriptionIdSchema = keySchema("subscription credential");
const resourceGroupNameSchema = keySchema("resource group name");
const gatewayNameSchema = keySchema("gateway name");
const virtualHubNameSchema = keySchema("VirtualHub name");
const virtualWanNameSchema = keySchema("VirtualWan name");
const connectionNameSchema = keySchema("connection name");
const p2sVpnServerConfigurationNameSchema = keySchema("P2SVpnServerConfiguration name");
const vpnSiteNameSchema = keySchema("VpnSite name");

const subResourceSchema = z.object({ id: shortText("Resource ID.").optional() }).strict();
const addressSpaceSchema = z
  .object({ addressPrefixes: z.array(shortText("Address block in CIDR notation.")).max(64).optional() })
  .strict();
const bgpSettingsSchema = z
  .object({
    asn: z.number().optional().describe("The BGP speaker's ASN."),
    bgpPeeringAddress: shortText("The BGP peering address and BGP identifier.").optional(),
    peerWeight: z.number().optional().describe("The weight added to routes learned from this BGP speaker."),
  })
  .strict();
const devicePropertiesSchema = z
  .object({
    deviceModel: shortText("Model of the device.").optional(),
    deviceVendor: shortText("Name of the device vendor.").optional(),
    linkSpeedInMbps: z.number().optional().describe("Link speed."),
  })
  .strict();
const ipsecPolicySchema = z
  .object({
    dhGroup: shortText("DH group.").optional(),
    ikeEncryption: shortText("IKE encryption.").optional(),
    ikeIntegrity: shortText("IKE integrity.").optional(),
    ipsecEncryption: shortText("IPSec encryption.").optional(),
    ipsecIntegrity: shortText("IPSec integrity.").optional(),
    pfsGroup: shortText("PFS group.").optional(),
    saDataSizeKilobytes: z.number().optional(),
    saLifeTimeSeconds: z.number().optional(),
  })
  .strict();
const vpnClientConnectionHealthSchema = z
  .object({
    allocatedIpAddresses: z.array(shortText("Allocated IP address.")).max(64).optional(),
    totalEgressBytesTransferred: z.number().optional(),
    totalIngressBytesTransferred: z.number().optional(),
    vpnClientConnectionsCount: z.number().optional(),
  })
  .strict();
const tagsRecordSchema = z
  .record(z.string().max(256))
  .refine((tags) => Object.keys(tags).length <= 64, "too many tags")
  .refine((tags) => Object.keys(tags).every((key) => !FORBIDDEN_KEYS.has(key)), "prototype pollution key rejected");
const tagsObjectSchema: z.ZodType<TagsObject> = z
  .object({ tags: tagsRecordSchema.optional().describe("Resource tags.") })
  .strict();

const hubVirtualNetworkConnectionSchema: z.ZodType<HubVirtualNetworkConnection> = z
  .object({
    etag: shortText("ETag.").optional(),
    id: shortText("Resource ID.").optional(),
    name: shortText("Resource name.").optional(),
    properties: z
      .object({
        allowHubToRemoteVnetTransit: z.boolean().optional(),
        allowRemoteVnetToUseHubVnetGateways: z.boolean().optional(),
        enableInternetSecurity: z.boolean().optional(),
        provisioningState: shortText("Provisioning state.").optional(),
        remoteVirtualNetwork: subResourceSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const p2sVpnGatewaySchema: z.ZodType<P2SVpnGateway> = z
  .object({
    etag: shortText("ETag.").optional(),
    id: shortText("Resource ID.").optional(),
    location: locationSchema(),
    name: shortText("Resource name.").optional(),
    properties: z
      .object({
        customRoutes: addressSpaceSchema.optional(),
        p2SVpnServerConfiguration: subResourceSchema.optional(),
        provisioningState: shortText("Provisioning state.").optional(),
        virtualHub: subResourceSchema.optional(),
        vpnClientAddressPool: addressSpaceSchema.optional(),
        vpnClientConnectionHealth: vpnClientConnectionHealthSchema.optional(),
        vpnGatewayScaleUnit: z.number().optional(),
      })
      .strict()
      .optional(),
    tags: tagsRecordSchema.optional(),
    type: shortText("Resource type.").optional(),
  })
  .strict();

const virtualHubSchema: z.ZodType<VirtualHub> = z
  .object({
    etag: shortText("ETag.").optional(),
    id: shortText("Resource ID.").optional(),
    location: locationSchema(),
    name: shortText("Resource name.").optional(),
    properties: z
      .object({
        addressPrefix: shortText("Address prefix.").optional(),
        expressRouteGateway: subResourceSchema.optional(),
        p2SVpnGateway: subResourceSchema.optional(),
        provisioningState: shortText("Provisioning state.").optional(),
        routeTable: z
          .object({
            routes: z
              .array(
                z
                  .object({
                    addressPrefixes: z.array(shortText("Address prefix.")).max(64).optional(),
                    nextHopIpAddress: shortText("Next hop IP address.").optional(),
                  })
                  .strict()
              )
              .max(256)
              .optional(),
          })
          .strict()
          .optional(),
        virtualNetworkConnections: z.array(hubVirtualNetworkConnectionSchema).max(256).optional(),
        virtualWan: subResourceSchema.optional(),
        vpnGateway: subResourceSchema.optional(),
      })
      .strict()
      .optional(),
    tags: tagsRecordSchema.optional(),
    type: shortText("Resource type.").optional(),
  })
  .strict();

const p2sVpnServerConfigurationSchema: z.ZodType<P2SVpnServerConfiguration> = z
  .object({
    etag: shortText("ETag.").optional(),
    id: shortText("Resource ID.").optional(),
    name: shortText("Resource name.").optional(),
    properties: z
      .object({
        etag: shortText("ETag.").optional(),
        name: shortText("Resource name.").optional(),
        p2SVpnGateways: z.array(subResourceSchema).max(256).optional(),
        provisioningState: shortText("Provisioning state.").optional(),
        radiusServerAddress: shortText("Radius server address.").optional(),
        radiusServerSecret: shortText("Radius server secret.").optional(),
        vpnClientIpsecPolicies: z.array(ipsecPolicySchema).max(64).optional(),
        vpnProtocols: z.array(shortText("VPN protocol.")).max(64).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const virtualWanSchema: z.ZodType<VirtualWAN> = z
  .object({
    etag: shortText("ETag.").optional(),
    id: shortText("Resource ID.").optional(),
    location: locationSchema(),
    name: shortText("Resource name.").optional(),
    properties: z
      .object({
        allowBranchToBranchTraffic: z.boolean().optional(),
        allowVnetToVnetTraffic: z.boolean().optional(),
        disableVpnEncryption: z.boolean().optional(),
        office365LocalBreakoutCategory: shortText("Office 365 breakout category.").optional(),
        p2SVpnServerConfigurations: z.array(p2sVpnServerConfigurationSchema).max(256).optional(),
        provisioningState: shortText("Provisioning state.").optional(),
        securityProviderName: shortText("Security provider name.").optional(),
        virtualHubs: z.array(subResourceSchema).max(256).optional(),
        vpnSites: z.array(subResourceSchema).max(256).optional(),
      })
      .strict()
      .optional(),
    tags: tagsRecordSchema.optional(),
    type: shortText("Resource type.").optional(),
  })
  .strict();

const vpnConnectionSchema: z.ZodType<VpnConnection> = z
  .object({
    etag: shortText("ETag.").optional(),
    id: shortText("Resource ID.").optional(),
    name: shortText("Resource name.").optional(),
    properties: z
      .object({
        connectionBandwidth: z.number().optional(),
        connectionStatus: shortText("Connection status.").optional(),
        egressBytesTransferred: z.number().optional(),
        enableBgp: z.boolean().optional(),
        enableInternetSecurity: z.boolean().optional(),
        enableRateLimiting: z.boolean().optional(),
        ingressBytesTransferred: z.number().optional(),
        ipsecPolicies: z.array(ipsecPolicySchema).max(64).optional(),
        provisioningState: shortText("Provisioning state.").optional(),
        remoteVpnSite: subResourceSchema.optional(),
        routingWeight: z.number().optional(),
        sharedKey: shortText("Shared key.").optional(),
        useLocalAzureIpAddress: z.boolean().optional(),
        usePolicyBasedTrafficSelectors: z.boolean().optional(),
        vpnConnectionProtocolType: shortText("VPN connection protocol.").optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const vpnGatewaySchema: z.ZodType<VpnGateway> = z
  .object({
    etag: shortText("ETag.").optional(),
    id: shortText("Resource ID.").optional(),
    location: locationSchema(),
    name: shortText("Resource name.").optional(),
    properties: z
      .object({
        bgpSettings: bgpSettingsSchema.optional(),
        connections: z.array(vpnConnectionSchema).max(256).optional(),
        provisioningState: shortText("Provisioning state.").optional(),
        virtualHub: subResourceSchema.optional(),
        vpnGatewayScaleUnit: z.number().optional(),
      })
      .strict()
      .optional(),
    tags: tagsRecordSchema.optional(),
    type: shortText("Resource type.").optional(),
  })
  .strict();

const vpnSiteSchema: z.ZodType<VpnSite> = z
  .object({
    etag: shortText("ETag.").optional(),
    id: shortText("Resource ID.").optional(),
    location: locationSchema(),
    name: shortText("Resource name.").optional(),
    properties: z
      .object({
        addressSpace: addressSpaceSchema.optional(),
        bgpProperties: bgpSettingsSchema.optional(),
        deviceProperties: devicePropertiesSchema.optional(),
        ipAddress: shortText("IP address.").optional(),
        isSecuritySite: z.boolean().optional(),
        provisioningState: shortText("Provisioning state.").optional(),
        siteKey: shortText("Site key.").optional(),
        virtualWan: subResourceSchema.optional(),
      })
      .strict()
      .optional(),
    tags: tagsRecordSchema.optional(),
    type: shortText("Resource type.").optional(),
  })
  .strict();

const vpnProfileParametersSchema: z.ZodType<P2SVpnProfileParameters> = z
  .object({ authenticationMethod: shortText("VPN client authentication method.").optional() })
  .strict();

const vpnSitesConfigurationRequestSchema: z.ZodType<GetVpnSitesConfigurationRequest> = z
  .object({
    outputBlobSasUrl: z
      .string()
      .min(1)
      .max(4096)
      .regex(/^https:\/\//, "outputBlobSasUrl must be an https URL")
      .describe("The sas-url to download the configurations for vpn-sites."),
    vpnSites: z
      .array(shortText("Resource ID of a vpn-site."))
      .max(256)
      .optional()
      .describe("List of resource-ids of the vpn-sites for which config is to be downloaded."),
  })
  .strict();

const subscriptionScopeSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();
const resourceGroupScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();
const gatewayKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    gatewayName: gatewayNameSchema,
  })
  .strict();
const gatewayBodySchema = gatewayKeySchema.extend({ body: p2sVpnGatewaySchema.describe("Parameters supplied to create or update the gateway.") }).strict();
const gatewayTagsSchema = gatewayKeySchema.extend({ body: tagsObjectSchema.describe("Parameters supplied to update gateway tags.") }).strict();
const gatewayProfileSchema = gatewayKeySchema
  .extend({ body: vpnProfileParametersSchema.describe("Parameters supplied to generate the VPN profile.") })
  .strict();
const virtualHubKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualHubName: virtualHubNameSchema,
  })
  .strict();
const virtualHubBodySchema = virtualHubKeySchema.extend({ body: virtualHubSchema.describe("Parameters supplied to create or update VirtualHub.") }).strict();
const virtualHubTagsSchema = virtualHubKeySchema.extend({ body: tagsObjectSchema.describe("Parameters supplied to update VirtualHub tags.") }).strict();
const hubConnectionKeySchema = virtualHubKeySchema.extend({ connectionName: connectionNameSchema }).strict();
const virtualWanKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualWanName: virtualWanNameSchema,
  })
  .strict();
const virtualWanBodySchema = virtualWanKeySchema.extend({ body: virtualWanSchema.describe("Parameters supplied to create or update VirtualWAN.") }).strict();
const virtualWanTagsSchema = virtualWanKeySchema.extend({ body: tagsObjectSchema.describe("Parameters supplied to update VirtualWAN tags.") }).strict();
const vpnConfigurationSchema = virtualWanKeySchema
  .extend({ body: vpnSitesConfigurationRequestSchema.describe("Parameters supplied to download vpn-sites configuration.") })
  .strict();
const p2sServerConfigurationKeySchema = virtualWanKeySchema.extend({ p2sVpnServerConfigurationName: p2sVpnServerConfigurationNameSchema }).strict();
const p2sServerConfigurationBodySchema = p2sServerConfigurationKeySchema
  .extend({ body: p2sVpnServerConfigurationSchema.describe("Parameters supplied to create or update a P2SVpnServerConfiguration.") })
  .strict();
const vpnGatewayKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    gatewayName: gatewayNameSchema,
  })
  .strict();
const vpnGatewayBodySchema = vpnGatewayKeySchema.extend({ body: vpnGatewaySchema.describe("Parameters supplied to create or update the vpn gateway.") }).strict();
const vpnGatewayTagsSchema = vpnGatewayKeySchema.extend({ body: tagsObjectSchema.describe("Parameters supplied to update vpn gateway tags.") }).strict();
const vpnConnectionKeySchema = vpnGatewayKeySchema.extend({ connectionName: connectionNameSchema }).strict();
const vpnConnectionBodySchema = vpnConnectionKeySchema
  .extend({ body: vpnConnectionSchema.describe("Parameters supplied to create or update a VPN connection.") })
  .strict();
const vpnSiteKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    vpnSiteName: vpnSiteNameSchema,
  })
  .strict();
const vpnSiteBodySchema = vpnSiteKeySchema.extend({ body: vpnSiteSchema.describe("Parameters supplied to create or update VpnSite.") }).strict();
const vpnSiteTagsSchema = vpnSiteKeySchema.extend({ body: tagsObjectSchema.describe("Parameters supplied to update VpnSite tags.") }).strict();

/**
 * Serialise tool output defensively: drop prototype-pollution keys, bound the
 * payload length, and never emit a raw bearer token.
 */
export function safeJsonText(data: unknown): string {
  if (typeof data === "string") {
    return redactSecrets(data).slice(0, MAX_TOOL_TEXT);
  }
  let text: string;
  try {
    text = JSON.stringify(data ?? null, (key, value: unknown) => (FORBIDDEN_KEYS.has(key) ? undefined : value)) ?? "null";
  } catch {
    text = "[unserialisable payload]";
  }
  return redactSecrets(text).slice(0, MAX_TOOL_TEXT);
}

function textResult(data: unknown): McpToolResult {
  return { content: [{ type: "text", text: safeJsonText(data) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = redactSecrets(error instanceof Error ? error.message : "Unknown error");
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: VirtualWanClient): readonly McpTool[] {
  return [
    {
      name: "p2s_vpn_gateways_list",
      description: "Lists all the P2SVpnGateways in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/p2svpnGateways",
      operationId: "P2sVpnGateways_List",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, (p): Promise<ListP2SVpnGatewaysResult> => client.p2sVpnGatewaysList(p.subscriptionId)),
    },
    {
      name: "virtual_hubs_list",
      description: "Lists all the VirtualHubs in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualHubs",
      operationId: "VirtualHubs_List",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, (p): Promise<ListVirtualHubsResult> => client.virtualHubsList(p.subscriptionId)),
    },
    {
      name: "virtual_wans_list",
      description: "Lists all the VirtualWANs in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualWans",
      operationId: "VirtualWans_List",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, (p): Promise<ListVirtualWANsResult> => client.virtualWansList(p.subscriptionId)),
    },
    {
      name: "vpn_gateways_list",
      description: "Lists all the VpnGateways in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnGateways",
      operationId: "VpnGateways_List",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, (p): Promise<ListVpnGatewaysResult> => client.vpnGatewaysList(p.subscriptionId)),
    },
    {
      name: "vpn_sites_list",
      description: "Lists all the VpnSites in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnSites",
      operationId: "VpnSites_List",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, (p): Promise<ListVpnSitesResult> => client.vpnSitesList(p.subscriptionId)),
    },
    {
      name: "p2s_vpn_gateways_list_by_resource_group",
      description: "Lists all the P2SVpnGateways in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways",
      operationId: "P2sVpnGateways_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, (p): Promise<ListP2SVpnGatewaysResult> =>
          client.p2sVpnGatewaysListByResourceGroup(p.subscriptionId, p.resourceGroupName)
        ),
    },
    {
      name: "p2s_vpn_gateways_delete",
      description: "Deletes a virtual wan p2s vpn gateway.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}",
      operationId: "P2sVpnGateways_Delete",
      inputSchema: gatewayKeySchema,
      handler: (input) =>
        run(gatewayKeySchema, input, async (p): Promise<null> => {
          await client.p2sVpnGatewaysDelete(p.subscriptionId, p.resourceGroupName, p.gatewayName);
          return null;
        }),
    },
    {
      name: "p2s_vpn_gateways_get",
      description: "Retrieves the details of a virtual wan p2s vpn gateway.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}",
      operationId: "P2sVpnGateways_Get",
      inputSchema: gatewayKeySchema,
      handler: (input) =>
        run(gatewayKeySchema, input, (p): Promise<P2SVpnGateway> =>
          client.p2sVpnGatewaysGet(p.subscriptionId, p.resourceGroupName, p.gatewayName)
        ),
    },
    {
      name: "p2s_vpn_gateways_update_tags",
      description: "Updates virtual wan p2s vpn gateway tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}",
      operationId: "P2sVpnGateways_UpdateTags",
      inputSchema: gatewayTagsSchema,
      handler: (input) =>
        run(gatewayTagsSchema, input, (p): Promise<P2SVpnGateway> =>
          client.p2sVpnGatewaysUpdateTags(p.subscriptionId, p.resourceGroupName, p.gatewayName, p.body)
        ),
    },
    {
      name: "p2s_vpn_gateways_create_or_update",
      description: "Creates a virtual wan p2s vpn gateway if it doesn't exist else updates the existing gateway.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}",
      operationId: "P2sVpnGateways_CreateOrUpdate",
      inputSchema: gatewayBodySchema,
      handler: (input) =>
        run(gatewayBodySchema, input, (p): Promise<P2SVpnGateway> =>
          client.p2sVpnGatewaysCreateOrUpdate(p.subscriptionId, p.resourceGroupName, p.gatewayName, p.body)
        ),
    },
    {
      name: "p2s_vpn_gateways_generate_vpn_profile",
      description: "Generates a VPN profile for a P2S client of the P2SVpnGateway in the specified resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}/generatevpnprofile",
      operationId: "P2sVpnGateways_GenerateVpnProfile",
      inputSchema: gatewayProfileSchema,
      handler: (input) =>
        run(gatewayProfileSchema, input, (p): Promise<VpnProfileResponse> =>
          client.p2sVpnGatewaysGenerateVpnProfile(p.subscriptionId, p.resourceGroupName, p.gatewayName, p.body)
        ),
    },
    {
      name: "p2s_vpn_gateways_get_connection_health",
      description: "Gets the connection health of P2S clients of the virtual wan P2SVpnGateway in the specified resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}/getP2sVpnConnectionHealth",
      operationId: "P2sVpnGateways_GetP2sVpnConnectionHealth",
      inputSchema: gatewayKeySchema,
      handler: (input) =>
        run(gatewayKeySchema, input, (p): Promise<P2SVpnGateway> =>
          client.p2sVpnGatewaysGetConnectionHealth(p.subscriptionId, p.resourceGroupName, p.gatewayName)
        ),
    },
    {
      name: "virtual_hubs_list_by_resource_group",
      description: "Lists all the VirtualHubs in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs",
      operationId: "VirtualHubs_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, (p): Promise<ListVirtualHubsResult> =>
          client.virtualHubsListByResourceGroup(p.subscriptionId, p.resourceGroupName)
        ),
    },
    {
      name: "virtual_hubs_delete",
      description: "Deletes a VirtualHub.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}",
      operationId: "VirtualHubs_Delete",
      inputSchema: virtualHubKeySchema,
      handler: (input) =>
        run(virtualHubKeySchema, input, async (p): Promise<null> => {
          await client.virtualHubsDelete(p.subscriptionId, p.resourceGroupName, p.virtualHubName);
          return null;
        }),
    },
    {
      name: "virtual_hubs_get",
      description: "Retrieves the details of a VirtualHub.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}",
      operationId: "VirtualHubs_Get",
      inputSchema: virtualHubKeySchema,
      handler: (input) =>
        run(virtualHubKeySchema, input, (p): Promise<VirtualHub> =>
          client.virtualHubsGet(p.subscriptionId, p.resourceGroupName, p.virtualHubName)
        ),
    },
    {
      name: "virtual_hubs_update_tags",
      description: "Updates VirtualHub tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}",
      operationId: "VirtualHubs_UpdateTags",
      inputSchema: virtualHubTagsSchema,
      handler: (input) =>
        run(virtualHubTagsSchema, input, (p): Promise<VirtualHub> =>
          client.virtualHubsUpdateTags(p.subscriptionId, p.resourceGroupName, p.virtualHubName, p.body)
        ),
    },
    {
      name: "virtual_hubs_create_or_update",
      description: "Creates a VirtualHub resource if it doesn't exist else updates the existing VirtualHub.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}",
      operationId: "VirtualHubs_CreateOrUpdate",
      inputSchema: virtualHubBodySchema,
      handler: (input) =>
        run(virtualHubBodySchema, input, (p): Promise<VirtualHub> =>
          client.virtualHubsCreateOrUpdate(p.subscriptionId, p.resourceGroupName, p.virtualHubName, p.body)
        ),
    },
    {
      name: "hub_virtual_network_connections_list",
      description: "Retrieves the details of all HubVirtualNetworkConnections.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections",
      operationId: "HubVirtualNetworkConnections_List",
      inputSchema: virtualHubKeySchema,
      handler: (input) =>
        run(virtualHubKeySchema, input, (p): Promise<ListHubVirtualNetworkConnectionsResult> =>
          client.hubVirtualNetworkConnectionsList(p.subscriptionId, p.resourceGroupName, p.virtualHubName)
        ),
    },
    {
      name: "hub_virtual_network_connections_get",
      description: "Retrieves the details of a HubVirtualNetworkConnection.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections/{connectionName}",
      operationId: "HubVirtualNetworkConnections_Get",
      inputSchema: hubConnectionKeySchema,
      handler: (input) =>
        run(hubConnectionKeySchema, input, (p): Promise<HubVirtualNetworkConnection> =>
          client.hubVirtualNetworkConnectionsGet(p.subscriptionId, p.resourceGroupName, p.virtualHubName, p.connectionName)
        ),
    },
    {
      name: "virtual_wans_list_by_resource_group",
      description: "Lists all the VirtualWANs in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans",
      operationId: "VirtualWans_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, (p): Promise<ListVirtualWANsResult> =>
          client.virtualWansListByResourceGroup(p.subscriptionId, p.resourceGroupName)
        ),
    },
    {
      name: "virtual_wans_delete",
      description: "Deletes a VirtualWAN.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}",
      operationId: "VirtualWans_Delete",
      inputSchema: virtualWanKeySchema,
      handler: (input) =>
        run(virtualWanKeySchema, input, async (p): Promise<null> => {
          await client.virtualWansDelete(p.subscriptionId, p.resourceGroupName, p.virtualWanName);
          return null;
        }),
    },
    {
      name: "virtual_wans_get",
      description: "Retrieves the details of a VirtualWAN.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}",
      operationId: "VirtualWans_Get",
      inputSchema: virtualWanKeySchema,
      handler: (input) =>
        run(virtualWanKeySchema, input, (p): Promise<VirtualWAN> =>
          client.virtualWansGet(p.subscriptionId, p.resourceGroupName, p.virtualWanName)
        ),
    },
    {
      name: "virtual_wans_update_tags",
      description: "Updates a VirtualWAN tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}",
      operationId: "VirtualWans_UpdateTags",
      inputSchema: virtualWanTagsSchema,
      handler: (input) =>
        run(virtualWanTagsSchema, input, (p): Promise<VirtualWAN> =>
          client.virtualWansUpdateTags(p.subscriptionId, p.resourceGroupName, p.virtualWanName, p.body)
        ),
    },
    {
      name: "virtual_wans_create_or_update",
      description: "Creates a VirtualWAN resource if it doesn't exist else updates the existing VirtualWAN.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}",
      operationId: "VirtualWans_CreateOrUpdate",
      inputSchema: virtualWanBodySchema,
      handler: (input) =>
        run(virtualWanBodySchema, input, (p): Promise<VirtualWAN> =>
          client.virtualWansCreateOrUpdate(p.subscriptionId, p.resourceGroupName, p.virtualWanName, p.body)
        ),
    },
    {
      name: "supported_security_providers",
      description: "Gives the supported security providers for the virtual wan.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWANName}/supportedSecurityProviders",
      operationId: "SupportedSecurityProviders",
      inputSchema: virtualWanKeySchema,
      handler: (input) =>
        run(virtualWanKeySchema, input, (p): Promise<VirtualWanSecurityProviders> =>
          client.supportedSecurityProviders(p.subscriptionId, p.resourceGroupName, p.virtualWanName)
        ),
    },
    {
      name: "vpn_sites_configuration_download",
      description: "Gives the sas-url to download the configurations for vpn-sites in a resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWANName}/vpnConfiguration",
      operationId: "VpnSitesConfiguration_Download",
      inputSchema: vpnConfigurationSchema,
      handler: (input) =>
        run(vpnConfigurationSchema, input, async (p): Promise<null> => {
          await client.vpnSitesConfigurationDownload(p.subscriptionId, p.resourceGroupName, p.virtualWanName, p.body);
          return null;
        }),
    },
    {
      name: "p2s_vpn_server_configurations_list_by_virtual_wan",
      description: "Retrieves all P2SVpnServerConfigurations for a particular VirtualWan.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWanName}/p2sVpnServerConfigurations",
      operationId: "P2sVpnServerConfigurations_ListByVirtualWan",
      inputSchema: virtualWanKeySchema,
      handler: (input) =>
        run(virtualWanKeySchema, input, (p): Promise<ListP2SVpnServerConfigurationsResult> =>
          client.p2sVpnServerConfigurationsListByVirtualWan(p.subscriptionId, p.resourceGroupName, p.virtualWanName)
        ),
    },
    {
      name: "p2s_vpn_server_configurations_delete",
      description: "Deletes a P2SVpnServerConfiguration.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}",
      operationId: "P2sVpnServerConfigurations_Delete",
      inputSchema: p2sServerConfigurationKeySchema,
      handler: (input) =>
        run(p2sServerConfigurationKeySchema, input, async (p): Promise<null> => {
          await client.p2sVpnServerConfigurationsDelete(
            p.subscriptionId,
            p.resourceGroupName,
            p.virtualWanName,
            p.p2sVpnServerConfigurationName
          );
          return null;
        }),
    },
    {
      name: "p2s_vpn_server_configurations_get",
      description: "Retrieves the details of a P2SVpnServerConfiguration.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}",
      operationId: "P2sVpnServerConfigurations_Get",
      inputSchema: p2sServerConfigurationKeySchema,
      handler: (input) =>
        run(p2sServerConfigurationKeySchema, input, (p): Promise<P2SVpnServerConfiguration> =>
          client.p2sVpnServerConfigurationsGet(
            p.subscriptionId,
            p.resourceGroupName,
            p.virtualWanName,
            p.p2sVpnServerConfigurationName
          )
        ),
    },
    {
      name: "p2s_vpn_server_configurations_create_or_update",
      description: "Creates a P2SVpnServerConfiguration to associate with a VirtualWan if it doesn't exist else updates the existing P2SVpnServerConfiguration.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}",
      operationId: "P2sVpnServerConfigurations_CreateOrUpdate",
      inputSchema: p2sServerConfigurationBodySchema,
      handler: (input) =>
        run(p2sServerConfigurationBodySchema, input, (p): Promise<P2SVpnServerConfiguration> =>
          client.p2sVpnServerConfigurationsCreateOrUpdate(
            p.subscriptionId,
            p.resourceGroupName,
            p.virtualWanName,
            p.p2sVpnServerConfigurationName,
            p.body
          )
        ),
    },
    {
      name: "vpn_gateways_list_by_resource_group",
      description: "Lists all the VpnGateways in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways",
      operationId: "VpnGateways_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, (p): Promise<ListVpnGatewaysResult> =>
          client.vpnGatewaysListByResourceGroup(p.subscriptionId, p.resourceGroupName)
        ),
    },
    {
      name: "vpn_gateways_delete",
      description: "Deletes a virtual wan vpn gateway.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}",
      operationId: "VpnGateways_Delete",
      inputSchema: vpnGatewayKeySchema,
      handler: (input) =>
        run(vpnGatewayKeySchema, input, async (p): Promise<null> => {
          await client.vpnGatewaysDelete(p.subscriptionId, p.resourceGroupName, p.gatewayName);
          return null;
        }),
    },
    {
      name: "vpn_gateways_get",
      description: "Retrieves the details of a virtual wan vpn gateway.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}",
      operationId: "VpnGateways_Get",
      inputSchema: vpnGatewayKeySchema,
      handler: (input) =>
        run(vpnGatewayKeySchema, input, (p): Promise<VpnGateway> =>
          client.vpnGatewaysGet(p.subscriptionId, p.resourceGroupName, p.gatewayName)
        ),
    },
    {
      name: "vpn_gateways_update_tags",
      description: "Updates virtual wan vpn gateway tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}",
      operationId: "VpnGateways_UpdateTags",
      inputSchema: vpnGatewayTagsSchema,
      handler: (input) =>
        run(vpnGatewayTagsSchema, input, (p): Promise<VpnGateway> =>
          client.vpnGatewaysUpdateTags(p.subscriptionId, p.resourceGroupName, p.gatewayName, p.body)
        ),
    },
    {
      name: "vpn_gateways_create_or_update",
      description: "Creates a virtual wan vpn gateway if it doesn't exist else updates the existing gateway.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}",
      operationId: "VpnGateways_CreateOrUpdate",
      inputSchema: vpnGatewayBodySchema,
      handler: (input) =>
        run(vpnGatewayBodySchema, input, (p): Promise<VpnGateway> =>
          client.vpnGatewaysCreateOrUpdate(p.subscriptionId, p.resourceGroupName, p.gatewayName, p.body)
        ),
    },
    {
      name: "vpn_gateways_reset",
      description: "Resets the primary of the vpn gateway in the specified resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/reset",
      operationId: "VpnGateways_Reset",
      inputSchema: vpnGatewayKeySchema,
      handler: (input) =>
        run(vpnGatewayKeySchema, input, (p): Promise<VpnGateway> =>
          client.vpnGatewaysReset(p.subscriptionId, p.resourceGroupName, p.gatewayName)
        ),
    },
    {
      name: "vpn_connections_list_by_vpn_gateway",
      description: "Retrieves all vpn connections for a particular virtual wan vpn gateway.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections",
      operationId: "VpnConnections_ListByVpnGateway",
      inputSchema: vpnGatewayKeySchema,
      handler: (input) =>
        run(vpnGatewayKeySchema, input, (p): Promise<ListVpnConnectionsResult> =>
          client.vpnConnectionsListByVpnGateway(p.subscriptionId, p.resourceGroupName, p.gatewayName)
        ),
    },
    {
      name: "vpn_connections_delete",
      description: "Deletes a vpn connection.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}",
      operationId: "VpnConnections_Delete",
      inputSchema: vpnConnectionKeySchema,
      handler: (input) =>
        run(vpnConnectionKeySchema, input, async (p): Promise<null> => {
          await client.vpnConnectionsDelete(p.subscriptionId, p.resourceGroupName, p.gatewayName, p.connectionName);
          return null;
        }),
    },
    {
      name: "vpn_connections_get",
      description: "Retrieves the details of a vpn connection.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}",
      operationId: "VpnConnections_Get",
      inputSchema: vpnConnectionKeySchema,
      handler: (input) =>
        run(vpnConnectionKeySchema, input, (p): Promise<VpnConnection> =>
          client.vpnConnectionsGet(p.subscriptionId, p.resourceGroupName, p.gatewayName, p.connectionName)
        ),
    },
    {
      name: "vpn_connections_create_or_update",
      description: "Creates a vpn connection to a scalable vpn gateway if it doesn't exist else updates the existing connection.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}",
      operationId: "VpnConnections_CreateOrUpdate",
      inputSchema: vpnConnectionBodySchema,
      handler: (input) =>
        run(vpnConnectionBodySchema, input, (p): Promise<VpnConnection> =>
          client.vpnConnectionsCreateOrUpdate(p.subscriptionId, p.resourceGroupName, p.gatewayName, p.connectionName, p.body)
        ),
    },
    {
      name: "vpn_sites_list_by_resource_group",
      description: "Lists all the vpnSites in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites",
      operationId: "VpnSites_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, (p): Promise<ListVpnSitesResult> =>
          client.vpnSitesListByResourceGroup(p.subscriptionId, p.resourceGroupName)
        ),
    },
    {
      name: "vpn_sites_delete",
      description: "Deletes a VpnSite.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}",
      operationId: "VpnSites_Delete",
      inputSchema: vpnSiteKeySchema,
      handler: (input) =>
        run(vpnSiteKeySchema, input, async (p): Promise<null> => {
          await client.vpnSitesDelete(p.subscriptionId, p.resourceGroupName, p.vpnSiteName);
          return null;
        }),
    },
    {
      name: "vpn_sites_get",
      description: "Retrieves the details of a VPN site.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}",
      operationId: "VpnSites_Get",
      inputSchema: vpnSiteKeySchema,
      handler: (input) =>
        run(vpnSiteKeySchema, input, (p): Promise<VpnSite> =>
          client.vpnSitesGet(p.subscriptionId, p.resourceGroupName, p.vpnSiteName)
        ),
    },
    {
      name: "vpn_sites_update_tags",
      description: "Updates VpnSite tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}",
      operationId: "VpnSites_UpdateTags",
      inputSchema: vpnSiteTagsSchema,
      handler: (input) =>
        run(vpnSiteTagsSchema, input, (p): Promise<VpnSite> =>
          client.vpnSitesUpdateTags(p.subscriptionId, p.resourceGroupName, p.vpnSiteName, p.body)
        ),
    },
    {
      name: "vpn_sites_create_or_update",
      description: "Creates a VpnSite resource if it doesn't exist else updates the existing VpnSite.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites/{vpnSiteName}",
      operationId: "VpnSites_CreateOrUpdate",
      inputSchema: vpnSiteBodySchema,
      handler: (input) =>
        run(vpnSiteBodySchema, input, (p): Promise<VpnSite> =>
          client.vpnSitesCreateOrUpdate(p.subscriptionId, p.resourceGroupName, p.vpnSiteName, p.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: VirtualWanClient): McpServer {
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
        return { content: [{ type: "text", text: `Unknown tool: ${safeJsonText(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new VirtualWanClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new VirtualWanClient());
