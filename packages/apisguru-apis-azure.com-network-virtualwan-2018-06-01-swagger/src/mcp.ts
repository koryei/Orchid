import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type HubVirtualNetworkConnection,
  type ListHubVirtualNetworkConnectionsResult,
  type ListVirtualHubsResult,
  type ListVirtualWANsResult,
  type ListVpnConnectionsResult,
  type ListVpnGatewaysResult,
  type ListVpnSitesResult,
  type TagsObject,
  type VirtualHub,
  type VirtualWAN,
  type VpnConfigurationBody,
  type VpnConnection,
  type VpnGateway,
  type VpnSite,
} from "./client";
import { VPN_CONFIGURATION_OPERATION } from "./patch-download";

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

/** Semantic MCP server exposing every operation of the VirtualWAN API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualwan-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network";
const RG_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const HUB_BASE = `${RG_BASE}/virtualHubs/{virtualHubName}`;
const WAN_BASE = `${RG_BASE}/virtualWans/{VirtualWANName}`;
const GATEWAY_BASE = `${RG_BASE}/vpnGateways/{gatewayName}`;
const CONNECTION_BASE = `${GATEWAY_BASE}/vpnConnections/{connectionName}`;
const SITE_BASE = `${RG_BASE}/vpnSites/{vpnSiteName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The resource group name.");

const hubNameSchema = z.string().min(1).max(256).describe("The name of the VirtualHub.");
const wanNameSchema = z.string().min(1).max(256).describe("The name of the VirtualWAN.");
const gatewayNameSchema = z.string().min(1).max(256).describe("The name of the vpn gateway.");
const connectionNameSchema = z.string().min(1).max(256).describe("The name of the vpn connection.");
const siteNameSchema = z.string().min(1).max(256).describe("The name of the VpnSite.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-06-01).");

const tagsSchema = z.record(z.string()).optional().describe("Resource tags.");

const subResourceSchema = z
  .object({ id: z.string().optional().describe("Resource ID.") })
  .strict();

const tagsObjectSchema = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags.") })
  .strict()
  .describe("Tags object for patch operations.");

const hubBodySchema = z
  .object({
    location: z.string().min(1).describe("Resource location."),
    tags: tagsSchema,
    properties: z
      .object({
        addressPrefix: z.string().optional().describe("Address-prefix for this VirtualHub."),
        virtualWan: subResourceSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("VirtualHub Resource.");

const wanBodySchema = z
  .object({
    location: z.string().min(1).describe("Resource location."),
    tags: tagsSchema,
    properties: z
      .object({
        disableVpnEncryption: z.boolean().optional().describe("Vpn encryption to be disabled or not."),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("VirtualWAN Resource.");

const gatewayBodySchema = z
  .object({
    location: z.string().min(1).describe("Resource location."),
    tags: tagsSchema,
    properties: z
      .object({
        virtualHub: subResourceSchema.optional(),
        policies: z
          .object({
            allowBranchToBranchTraffic: z.boolean().optional(),
            allowVnetToVnetTraffic: z.boolean().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("VpnGateway Resource.");

const siteBodySchema = z
  .object({
    location: z.string().min(1).describe("Resource location."),
    tags: tagsSchema,
    properties: z
      .object({
        ipAddress: z.string().optional().describe("The ip-address for the vpn-site."),
        siteKey: z.string().optional().describe("The key for vpn-site that can be used for connections."),
        virtualWAN: subResourceSchema.optional(),
        addressSpace: z
          .object({ addressPrefixes: z.array(z.string()).optional() })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("VpnSite Resource.");

const connectionBodySchema = z
  .object({
    name: z.string().optional().describe("The name of the resource."),
    properties: z
      .object({
        remoteVpnSite: subResourceSchema.optional(),
        routingWeight: z.number().int().optional().describe("routing weight for vpn connection."),
        enableBgp: z.boolean().optional().describe("EnableBgp flag."),
        sharedKey: z.string().optional().describe("SharedKey for the vpn connection."),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("VpnConnection Resource.");

const configurationBodySchema = z
  .object({
    outputBlobSasUrl: z.string().optional().describe("The sas-url to download the configurations for vpn-sites."),
    vpnSites: z
      .array(subResourceSchema)
      .optional()
      .describe("List of resource-ids of the vpn-sites for which config is to be downloaded."),
  })
  .strict()
  .describe("Parameters supplied to download vpn-sites configuration.");

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const hubSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualHubName: hubNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const hubConnectionSchema = hubSchema
  .extend({ connectionName: connectionNameSchema })
  .describe("Hub virtual network connection parameters.");

const wanSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualWanName: wanNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const gatewaySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    gatewayName: gatewayNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionSchema = gatewaySchema
  .extend({ connectionName: connectionNameSchema })
  .describe("Vpn connection parameters.");

const siteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    vpnSiteName: siteNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const hubBodyToolSchema = hubSchema.extend({ body: hubBodySchema });
const hubTagsToolSchema = hubSchema.extend({ body: tagsObjectSchema });
const wanBodyToolSchema = wanSchema.extend({ body: wanBodySchema });
const wanTagsToolSchema = wanSchema.extend({ body: tagsObjectSchema });
const wanConfigurationToolSchema = wanSchema.extend({ body: configurationBodySchema });
const gatewayBodyToolSchema = gatewaySchema.extend({ body: gatewayBodySchema });
const gatewayTagsToolSchema = gatewaySchema.extend({ body: tagsObjectSchema });
const connectionBodyToolSchema = connectionSchema.extend({ body: connectionBodySchema });
const siteBodyToolSchema = siteSchema.extend({ body: siteBodySchema });
const siteTagsToolSchema = siteSchema.extend({ body: tagsObjectSchema });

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
      name: "virtual_hubs_list",
      description: "Lists all the VirtualHubs in a subscription.",
      method: "GET",
      path: `${SUB_BASE}/virtualHubs`,
      operationId: "VirtualHubs_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ListVirtualHubsResult> =>
          client.virtualHubsList({ subscriptionId: parsed.subscriptionId }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "virtual_wans_list",
      description: "Lists all the VirtualWANs in a subscription.",
      method: "GET",
      path: `${SUB_BASE}/virtualWans`,
      operationId: "VirtualWANs_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ListVirtualWANsResult> =>
          client.virtualWansList({ subscriptionId: parsed.subscriptionId }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "vpn_gateways_list",
      description: "Lists all the VpnGateways in a subscription.",
      method: "GET",
      path: `${SUB_BASE}/vpnGateways`,
      operationId: "VpnGateways_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ListVpnGatewaysResult> =>
          client.vpnGatewaysList({ subscriptionId: parsed.subscriptionId }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "vpn_sites_list",
      description: "Lists all the VpnSites in a subscription.",
      method: "GET",
      path: `${SUB_BASE}/vpnSites`,
      operationId: "VpnSites_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ListVpnSitesResult> =>
          client.vpnSitesList({ subscriptionId: parsed.subscriptionId }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "virtual_hubs_list_by_resource_group",
      description: "Lists all the VirtualHubs in a resource group.",
      method: "GET",
      path: `${RG_BASE}/virtualHubs`,
      operationId: "VirtualHubs_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ListVirtualHubsResult> =>
          client.virtualHubsListByResourceGroup(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_hubs_delete",
      description: "Deletes a VirtualHub (long running operation).",
      method: "DELETE",
      path: HUB_BASE,
      operationId: "VirtualHubs_Delete",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed): Promise<void> =>
          client.virtualHubsDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualHubName: parsed.virtualHubName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_hubs_get",
      description: "Retrieves the details of a VirtualHub.",
      method: "GET",
      path: HUB_BASE,
      operationId: "VirtualHubs_Get",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed): Promise<VirtualHub> =>
          client.virtualHubsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualHubName: parsed.virtualHubName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_hubs_update_tags",
      description: "Updates VirtualHub tags (long running operation).",
      method: "PATCH",
      path: HUB_BASE,
      operationId: "VirtualHubs_UpdateTags",
      inputSchema: hubTagsToolSchema,
      handler: (input) =>
        run(hubTagsToolSchema, input, async (parsed): Promise<VirtualHub> =>
          client.virtualHubsUpdateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualHubName: parsed.virtualHubName,
            },
            parsed.body as TagsObject,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_hubs_create_or_update",
      description: "Creates a VirtualHub if it does not exist, else updates the existing one (long running).",
      method: "PUT",
      path: HUB_BASE,
      operationId: "VirtualHubs_CreateOrUpdate",
      inputSchema: hubBodyToolSchema,
      handler: (input) =>
        run(hubBodyToolSchema, input, async (parsed): Promise<VirtualHub> =>
          client.virtualHubsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualHubName: parsed.virtualHubName,
            },
            parsed.body as VirtualHub,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "hub_virtual_network_connections_list",
      description: "Retrieves the details of all HubVirtualNetworkConnections.",
      method: "GET",
      path: `${HUB_BASE}/hubVirtualNetworkConnections`,
      operationId: "HubVirtualNetworkConnections_List",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed): Promise<ListHubVirtualNetworkConnectionsResult> =>
          client.hubVirtualNetworkConnectionsList(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualHubName: parsed.virtualHubName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "hub_virtual_network_connections_get",
      description: "Retrieves the details of a HubVirtualNetworkConnection.",
      method: "GET",
      path: `${HUB_BASE}/hubVirtualNetworkConnections/{connectionName}`,
      operationId: "HubVirtualNetworkConnections_Get",
      inputSchema: hubConnectionSchema,
      handler: (input) =>
        run(hubConnectionSchema, input, async (parsed): Promise<HubVirtualNetworkConnection> =>
          client.hubVirtualNetworkConnectionsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualHubName: parsed.virtualHubName,
              connectionName: parsed.connectionName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_wans_list_by_resource_group",
      description: "Lists all the VirtualWANs in a resource group.",
      method: "GET",
      path: `${RG_BASE}/virtualWans`,
      operationId: "VirtualWANs_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ListVirtualWANsResult> =>
          client.virtualWansListByResourceGroup(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_wans_delete",
      description: "Deletes a VirtualWAN (long running operation).",
      method: "DELETE",
      path: WAN_BASE,
      operationId: "VirtualWANs_Delete",
      inputSchema: wanSchema,
      handler: (input) =>
        run(wanSchema, input, async (parsed): Promise<void> =>
          client.virtualWansDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualWanName: parsed.virtualWanName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_wans_get",
      description: "Retrieves the details of a VirtualWAN.",
      method: "GET",
      path: WAN_BASE,
      operationId: "VirtualWANs_Get",
      inputSchema: wanSchema,
      handler: (input) =>
        run(wanSchema, input, async (parsed): Promise<VirtualWAN> =>
          client.virtualWansGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualWanName: parsed.virtualWanName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_wans_update_tags",
      description: "Updates VirtualWAN tags (long running operation).",
      method: "PATCH",
      path: WAN_BASE,
      operationId: "VirtualWANs_UpdateTags",
      inputSchema: wanTagsToolSchema,
      handler: (input) =>
        run(wanTagsToolSchema, input, async (parsed): Promise<VirtualWAN> =>
          client.virtualWansUpdateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualWanName: parsed.virtualWanName,
            },
            parsed.body as TagsObject,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_wans_create_or_update",
      description: "Creates a VirtualWAN if it does not exist, else updates the existing one (long running).",
      method: "PUT",
      path: WAN_BASE,
      operationId: "VirtualWANs_CreateOrUpdate",
      inputSchema: wanBodyToolSchema,
      handler: (input) =>
        run(wanBodyToolSchema, input, async (parsed): Promise<VirtualWAN> =>
          client.virtualWansCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualWanName: parsed.virtualWanName,
            },
            parsed.body as VirtualWAN,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "vpn_sites_configuration_download",
      description: "Gives the sas-url to download the configurations for vpn-sites in a resource group.",
      method: VPN_CONFIGURATION_OPERATION.method,
      path: VPN_CONFIGURATION_OPERATION.path,
      operationId: VPN_CONFIGURATION_OPERATION.operationId,
      inputSchema: wanConfigurationToolSchema,
      handler: (input) =>
        run(wanConfigurationToolSchema, input, async (parsed): Promise<void> =>
          client.vpnSitesConfigurationDownload(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualWanName: parsed.virtualWanName,
            },
            parsed.body as VpnConfigurationBody,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "vpn_gateways_list_by_resource_group",
      description: "Lists all the VpnGateways in a resource group.",
      method: "GET",
      path: `${RG_BASE}/vpnGateways`,
      operationId: "VpnGateways_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ListVpnGatewaysResult> =>
          client.vpnGatewaysListByResourceGroup(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "vpn_gateways_delete",
      description: "Deletes a virtual wan vpn gateway (long running operation).",
      method: "DELETE",
      path: GATEWAY_BASE,
      operationId: "VpnGateways_Delete",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<void> =>
          client.vpnGatewaysDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              gatewayName: parsed.gatewayName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "vpn_gateways_get",
      description: "Retrieves the details of a virtual wan vpn gateway.",
      method: "GET",
      path: GATEWAY_BASE,
      operationId: "VpnGateways_Get",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<VpnGateway> =>
          client.vpnGatewaysGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              gatewayName: parsed.gatewayName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "vpn_gateways_update_tags",
      description: "Updates virtual wan vpn gateway tags (long running operation).",
      method: "PATCH",
      path: GATEWAY_BASE,
      operationId: "VpnGateways_UpdateTags",
      inputSchema: gatewayTagsToolSchema,
      handler: (input) =>
        run(gatewayTagsToolSchema, input, async (parsed): Promise<VpnGateway> =>
          client.vpnGatewaysUpdateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              gatewayName: parsed.gatewayName,
            },
            parsed.body as TagsObject,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "vpn_gateways_create_or_update",
      description: "Creates a virtual wan vpn gateway if it does not exist, else updates it (long running).",
      method: "PUT",
      path: GATEWAY_BASE,
      operationId: "VpnGateways_CreateOrUpdate",
      inputSchema: gatewayBodyToolSchema,
      handler: (input) =>
        run(gatewayBodyToolSchema, input, async (parsed): Promise<VpnGateway> =>
          client.vpnGatewaysCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              gatewayName: parsed.gatewayName,
            },
            parsed.body as VpnGateway,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "vpn_connections_list_by_vpn_gateway",
      description: "Retrieves all vpn connections for a particular virtual wan vpn gateway.",
      method: "GET",
      path: `${GATEWAY_BASE}/vpnConnections`,
      operationId: "VpnConnections_ListByVpnGateway",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<ListVpnConnectionsResult> =>
          client.vpnConnectionsListByVpnGateway(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              gatewayName: parsed.gatewayName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "vpn_connections_delete",
      description: "Deletes a vpn connection (long running operation).",
      method: "DELETE",
      path: CONNECTION_BASE,
      operationId: "VpnConnections_Delete",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<void> =>
          client.vpnConnectionsDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              gatewayName: parsed.gatewayName,
              connectionName: parsed.connectionName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "vpn_connections_get",
      description: "Retrieves the details of a vpn connection.",
      method: "GET",
      path: CONNECTION_BASE,
      operationId: "VpnConnections_Get",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<VpnConnection> =>
          client.vpnConnectionsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              gatewayName: parsed.gatewayName,
              connectionName: parsed.connectionName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "vpn_connections_create_or_update",
      description: "Creates a vpn connection to a scalable vpn gateway if it does not exist, else updates it.",
      method: "PUT",
      path: CONNECTION_BASE,
      operationId: "VpnConnections_CreateOrUpdate",
      inputSchema: connectionBodyToolSchema,
      handler: (input) =>
        run(connectionBodyToolSchema, input, async (parsed): Promise<VpnConnection> =>
          client.vpnConnectionsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              gatewayName: parsed.gatewayName,
              connectionName: parsed.connectionName,
            },
            parsed.body as VpnConnection,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "vpn_sites_list_by_resource_group",
      description: "Lists all the vpnSites in a resource group.",
      method: "GET",
      path: `${RG_BASE}/vpnSites`,
      operationId: "VpnSites_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ListVpnSitesResult> =>
          client.vpnSitesListByResourceGroup(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "vpn_sites_delete",
      description: "Deletes a VpnSite (long running operation).",
      method: "DELETE",
      path: SITE_BASE,
      operationId: "VpnSites_Delete",
      inputSchema: siteSchema,
      handler: (input) =>
        run(siteSchema, input, async (parsed): Promise<void> =>
          client.vpnSitesDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vpnSiteName: parsed.vpnSiteName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "vpn_sites_get",
      description: "Retrieves the details of a VPN site.",
      method: "GET",
      path: SITE_BASE,
      operationId: "VpnSites_Get",
      inputSchema: siteSchema,
      handler: (input) =>
        run(siteSchema, input, async (parsed): Promise<VpnSite> =>
          client.vpnSitesGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vpnSiteName: parsed.vpnSiteName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "vpn_sites_update_tags",
      description: "Updates VpnSite tags (long running operation).",
      method: "PATCH",
      path: SITE_BASE,
      operationId: "VpnSites_UpdateTags",
      inputSchema: siteTagsToolSchema,
      handler: (input) =>
        run(siteTagsToolSchema, input, async (parsed): Promise<VpnSite> =>
          client.vpnSitesUpdateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vpnSiteName: parsed.vpnSiteName,
            },
            parsed.body as TagsObject,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "vpn_sites_create_or_update",
      description: "Creates a VpnSite if it does not exist, else updates the existing one (long running).",
      method: "PUT",
      path: SITE_BASE,
      operationId: "VpnSites_CreateOrUpdate",
      inputSchema: siteBodyToolSchema,
      handler: (input) =>
        run(siteBodyToolSchema, input, async (parsed): Promise<VpnSite> =>
          client.vpnSitesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vpnSiteName: parsed.vpnSiteName,
            },
            parsed.body as VpnSite,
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

export type { ClientOptions, VpnConfigurationBody };
