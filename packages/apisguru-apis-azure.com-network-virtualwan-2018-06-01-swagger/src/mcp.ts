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
import { MAX_RECORD_ENTRIES, MAX_RECORD_VALUE_LENGTH, isSafeKey, redactSecrets } from "./guard";
import { assertBoundedInput } from "./mcp-prelude";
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

/** Azure resource names: bounded, no separators or control characters. */
const RESOURCE_NAME = /^[A-Za-z0-9._()-]{1,256}$/;

/** Control characters are never valid inside a resource name or tag. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** A resource name that cannot traverse or inject into the request path. */
function resourceName(description: string): z.ZodString {
  return z.string().min(1).max(256).regex(RESOURCE_NAME).describe(description);
}

/** Azure service API versions are date shaped (`2018-06-01`). */
const API_VERSION = /^\d{4}-\d{2}-\d{2}(?:-preview)?$/;

/** Tag record that rejects prototype-pollution keys and oversized values. */
const tagsSchema = z
  .record(
    z
      .string()
      .max(MAX_RECORD_VALUE_LENGTH)
      .refine((value) => !CONTROL_CHARS.test(value), "Tag values must not contain control characters")
  )
  .superRefine((value, ctx) => {
    const keys = Object.keys(value);
    if (keys.length > MAX_RECORD_ENTRIES) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Too many tags" });
    }
    for (const key of keys) {
      if (!isSafeKey(key)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Unsafe tag key: ${key}` });
      }
    }
  })
  .optional()
  .describe("Resource tags.");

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

const hubNameSchema = resourceName("The name of the VirtualHub.");
const wanNameSchema = resourceName("The name of the VirtualWAN.");
const gatewayNameSchema = resourceName("The name of the vpn gateway.");
const connectionNameSchema = resourceName("The name of the vpn connection.");
const siteNameSchema = resourceName("The name of the VpnSite.");

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(API_VERSION)
  .optional()
  .describe("Client API version override (defaults to 2018-06-01).");

const subResourceSchema = z.object({ id: z.string().max(2048).optional().describe("Resource ID.") }).strict();

const tagsObjectSchema = z.object({ tags: tagsSchema }).strict().describe("Tags object for patch operations.");

const hubBodySchema = z
  .object({
    location: z.string().min(1).max(256).describe("Resource location."),
    tags: tagsSchema,
    properties: z
      .object({
        addressPrefix: z.string().max(64).optional().describe("Address-prefix for this VirtualHub."),
        virtualWan: subResourceSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("VirtualHub Resource.");

const wanBodySchema = z
  .object({
    location: z.string().min(1).max(256).describe("Resource location."),
    tags: tagsSchema,
    properties: z
      .object({ disableVpnEncryption: z.boolean().optional().describe("Vpn encryption to be disabled or not.") })
      .strict()
      .optional(),
  })
  .strict()
  .describe("VirtualWAN Resource.");

const gatewayBodySchema = z
  .object({
    location: z.string().min(1).max(256).describe("Resource location."),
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
    location: z.string().min(1).max(256).describe("Resource location."),
    tags: tagsSchema,
    properties: z
      .object({
        ipAddress: z.string().max(64).optional().describe("The ip-address for the vpn-site."),
        siteKey: z.string().max(1024).optional().describe("The key for vpn-site that can be used for connections."),
        virtualWAN: subResourceSchema.optional(),
        addressSpace: z
          .object({ addressPrefixes: z.array(z.string().max(64)).max(64).optional() })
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
    name: z.string().max(256).optional().describe("The name of the resource."),
    properties: z
      .object({
        remoteVpnSite: subResourceSchema.optional(),
        routingWeight: z.number().int().optional().describe("routing weight for vpn connection."),
        enableBgp: z.boolean().optional().describe("EnableBgp flag."),
        sharedKey: z.string().max(1024).optional().describe("SharedKey for the vpn connection."),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("VpnConnection Resource.");

const configurationBodySchema = z
  .object({
    outputBlobSasUrl: z
      .string()
      .max(2048)
      .optional()
      .describe("The sas-url to download the configurations for vpn-sites."),
    vpnSites: z
      .array(subResourceSchema)
      .max(256)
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

const hubConnectionSchema = hubSchema.extend({ connectionName: connectionNameSchema });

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

const connectionSchema = gatewaySchema.extend({ connectionName: connectionNameSchema });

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
  const message = error instanceof Error ? redactSecrets(error.message) : "Unknown error";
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
    assertBoundedInput(input);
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

/** Declarative definition of one MCP tool. */
interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly execute: (client: OrchidClient, parsed: z.infer<Schema>) => Promise<unknown>;
}

function toolFor<Schema extends z.ZodTypeAny>(client: OrchidClient, spec: ToolSpec<Schema>): McpTool<Schema> {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.schema,
    handler: (input) => run(spec.schema, input, (parsed) => spec.execute(client, parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tools: McpTool[] = [
    toolFor(client, {
      name: "virtual_hubs_list",
      description: "Lists all the VirtualHubs in a subscription.",
      method: "GET",
      path: `${SUB_BASE}/virtualHubs`,
      operationId: "VirtualHubs_List",
      schema: subscriptionSchema,
      execute: (c, p) => c.virtualHubsList({ subscriptionId: p.subscriptionId }, { apiVersion: p.apiVersion }),
    }),
    toolFor(client, {
      name: "virtual_wans_list",
      description: "Lists all the VirtualWANs in a subscription.",
      method: "GET",
      path: `${SUB_BASE}/virtualWans`,
      operationId: "VirtualWANs_List",
      schema: subscriptionSchema,
      execute: (c, p) => c.virtualWansList({ subscriptionId: p.subscriptionId }, { apiVersion: p.apiVersion }),
    }),
    toolFor(client, {
      name: "vpn_gateways_list",
      description: "Lists all the VpnGateways in a subscription.",
      method: "GET",
      path: `${SUB_BASE}/vpnGateways`,
      operationId: "VpnGateways_List",
      schema: subscriptionSchema,
      execute: (c, p) => c.vpnGatewaysList({ subscriptionId: p.subscriptionId }, { apiVersion: p.apiVersion }),
    }),
    toolFor(client, {
      name: "vpn_sites_list",
      description: "Lists all the VpnSites in a subscription.",
      method: "GET",
      path: `${SUB_BASE}/vpnSites`,
      operationId: "VpnSites_List",
      schema: subscriptionSchema,
      execute: (c, p) => c.vpnSitesList({ subscriptionId: p.subscriptionId }, { apiVersion: p.apiVersion }),
    }),
    toolFor(client, {
      name: "virtual_hubs_list_by_resource_group",
      description: "Lists all the VirtualHubs in a resource group.",
      method: "GET",
      path: `${RG_BASE}/virtualHubs`,
      operationId: "VirtualHubs_ListByResourceGroup",
      schema: resourceGroupSchema,
      execute: (c, p) =>
        c.virtualHubsListByResourceGroup(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName },
          { apiVersion: p.apiVersion }
        ),
    }),
    toolFor(client, {
      name: "virtual_hubs_delete",
      description: "Deletes a VirtualHub (long running operation).",
      method: "DELETE",
      path: HUB_BASE,
      operationId: "VirtualHubs_Delete",
      schema: hubSchema,
      execute: (c, p) =>
        c.virtualHubsDelete(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, virtualHubName: p.virtualHubName },
          { apiVersion: p.apiVersion }
        ),
    }),
    toolFor(client, {
      name: "virtual_hubs_get",
      description: "Retrieves the details of a VirtualHub.",
      method: "GET",
      path: HUB_BASE,
      operationId: "VirtualHubs_Get",
      schema: hubSchema,
      execute: (c, p): Promise<VirtualHub> =>
        c.virtualHubsGet(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, virtualHubName: p.virtualHubName },
          { apiVersion: p.apiVersion }
        ),
    }),
    toolFor(client, {
      name: "virtual_hubs_update_tags",
      description: "Updates VirtualHub tags (long running operation).",
      method: "PATCH",
      path: HUB_BASE,
      operationId: "VirtualHubs_UpdateTags",
      schema: hubTagsToolSchema,
      execute: (c, p) =>
        c.virtualHubsUpdateTags(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, virtualHubName: p.virtualHubName },
          p.body as TagsObject,
          { apiVersion: p.apiVersion }
        ),
    }),
    toolFor(client, {
      name: "virtual_hubs_create_or_update",
      description: "Creates a VirtualHub if it does not exist, else updates the existing one (long running).",
      method: "PUT",
      path: HUB_BASE,
      operationId: "VirtualHubs_CreateOrUpdate",
      schema: hubBodyToolSchema,
      execute: (c, p) =>
        c.virtualHubsCreateOrUpdate(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, virtualHubName: p.virtualHubName },
          p.body as VirtualHub,
          { apiVersion: p.apiVersion }
        ),
    }),
    toolFor(client, {
      name: "hub_virtual_network_connections_list",
      description: "Retrieves the details of all HubVirtualNetworkConnections.",
      method: "GET",
      path: `${HUB_BASE}/hubVirtualNetworkConnections`,
      operationId: "HubVirtualNetworkConnections_List",
      schema: hubSchema,
      execute: (c, p): Promise<ListHubVirtualNetworkConnectionsResult> =>
        c.hubVirtualNetworkConnectionsList(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, virtualHubName: p.virtualHubName },
          { apiVersion: p.apiVersion }
        ),
    }),
    toolFor(client, {
      name: "hub_virtual_network_connections_get",
      description: "Retrieves the details of a HubVirtualNetworkConnection.",
      method: "GET",
      path: `${HUB_BASE}/hubVirtualNetworkConnections/{connectionName}`,
      operationId: "HubVirtualNetworkConnections_Get",
      schema: hubConnectionSchema,
      execute: (c, p): Promise<HubVirtualNetworkConnection> =>
        c.hubVirtualNetworkConnectionsGet(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualHubName: p.virtualHubName,
            connectionName: p.connectionName,
          },
          { apiVersion: p.apiVersion }
        ),
    }),
    toolFor(client, {
      name: "virtual_wans_list_by_resource_group",
      description: "Lists all the VirtualWANs in a resource group.",
      method: "GET",
      path: `${RG_BASE}/virtualWans`,
      operationId: "VirtualWANs_ListByResourceGroup",
      schema: resourceGroupSchema,
      execute: (c, p): Promise<ListVirtualWANsResult> =>
        c.virtualWansListByResourceGroup(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName },
          { apiVersion: p.apiVersion }
        ),
    }),
    toolFor(client, {
      name: "virtual_wans_delete",
      description: "Deletes a VirtualWAN (long running operation).",
      method: "DELETE",
      path: WAN_BASE,
      operationId: "VirtualWANs_Delete",
      schema: wanSchema,
      execute: (c, p) =>
        c.virtualWansDelete(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, virtualWanName: p.virtualWanName },
          { apiVersion: p.apiVersion }
        ),
    }),
    toolFor(client, {
      name: "virtual_wans_get",
      description: "Retrieves the details of a VirtualWAN.",
      method: "GET",
      path: WAN_BASE,
      operationId: "VirtualWANs_Get",
      schema: wanSchema,
      execute: (c, p): Promise<VirtualWAN> =>
        c.virtualWansGet(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, virtualWanName: p.virtualWanName },
          { apiVersion: p.apiVersion }
        ),
    }),
    toolFor(client, {
      name: "virtual_wans_update_tags",
      description: "Updates VirtualWAN tags (long running operation).",
      method: "PATCH",
      path: WAN_BASE,
      operationId: "VirtualWANs_UpdateTags",
      schema: wanTagsToolSchema,
      execute: (c, p) =>
        c.virtualWansUpdateTags(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, virtualWanName: p.virtualWanName },
          p.body as TagsObject,
          { apiVersion: p.apiVersion }
        ),
    }),
    toolFor(client, {
      name: "virtual_wans_create_or_update",
      description: "Creates a VirtualWAN if it does not exist, else updates the existing one (long running).",
      method: "PUT",
      path: WAN_BASE,
      operationId: "VirtualWANs_CreateOrUpdate",
      schema: wanBodyToolSchema,
      execute: (c, p) =>
        c.virtualWansCreateOrUpdate(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, virtualWanName: p.virtualWanName },
          p.body as VirtualWAN,
          { apiVersion: p.apiVersion }
        ),
    }),
    toolFor(client, {
      name: "vpn_sites_configuration_download",
      description: "Gives the sas-url to download the configurations for vpn-sites in a resource group.",
      method: VPN_CONFIGURATION_OPERATION.method,
      path: VPN_CONFIGURATION_OPERATION.path,
      operationId: VPN_CONFIGURATION_OPERATION.operationId,
      schema: wanConfigurationToolSchema,
      execute: (c, p) =>
        c.vpnSitesConfigurationDownload(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, virtualWanName: p.virtualWanName },
          p.body as VpnConfigurationBody,
          { apiVersion: p.apiVersion }
        ),
    }),
    toolFor(client, {
      name: "vpn_gateways_list_by_resource_group",
      description: "Lists all the VpnGateways in a resource group.",
      method: "GET",
      path: `${RG_BASE}/vpnGateways`,
      operationId: "VpnGateways_ListByResourceGroup",
      schema: resourceGroupSchema,
      execute: (c, p): Promise<ListVpnGatewaysResult> =>
        c.vpnGatewaysListByResourceGroup(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName },
          { apiVersion: p.apiVersion }
        ),
    }),
    toolFor(client, {
      name: "vpn_gateways_delete",
      description: "Deletes a virtual wan vpn gateway (long running operation).",
      method: "DELETE",
      path: GATEWAY_BASE,
      operationId: "VpnGateways_Delete",
      schema: gatewaySchema,
      execute: (c, p) =>
        c.vpnGatewaysDelete(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, gatewayName: p.gatewayName },
          { apiVersion: p.apiVersion }
        ),
    }),
    toolFor(client, {
      name: "vpn_gateways_get",
      description: "Retrieves the details of a virtual wan vpn gateway.",
      method: "GET",
      path: GATEWAY_BASE,
      operationId: "VpnGateways_Get",
      schema: gatewaySchema,
      execute: (c, p): Promise<VpnGateway> =>
        c.vpnGatewaysGet(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, gatewayName: p.gatewayName },
          { apiVersion: p.apiVersion }
        ),
    }),
    toolFor(client, {
      name: "vpn_gateways_update_tags",
      description: "Updates virtual wan vpn gateway tags (long running operation).",
      method: "PATCH",
      path: GATEWAY_BASE,
      operationId: "VpnGateways_UpdateTags",
      schema: gatewayTagsToolSchema,
      execute: (c, p) =>
        c.vpnGatewaysUpdateTags(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, gatewayName: p.gatewayName },
          p.body as TagsObject,
          { apiVersion: p.apiVersion }
        ),
    }),
    toolFor(client, {
      name: "vpn_gateways_create_or_update",
      description: "Creates a virtual wan vpn gateway if it does not exist, else updates it (long running).",
      method: "PUT",
      path: GATEWAY_BASE,
      operationId: "VpnGateways_CreateOrUpdate",
      schema: gatewayBodyToolSchema,
      execute: (c, p) =>
        c.vpnGatewaysCreateOrUpdate(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, gatewayName: p.gatewayName },
          p.body as VpnGateway,
          { apiVersion: p.apiVersion }
        ),
    }),
    toolFor(client, {
      name: "vpn_connections_list_by_vpn_gateway",
      description: "Retrieves all vpn connections for a particular virtual wan vpn gateway.",
      method: "GET",
      path: `${GATEWAY_BASE}/vpnConnections`,
      operationId: "VpnConnections_ListByVpnGateway",
      schema: gatewaySchema,
      execute: (c, p): Promise<ListVpnConnectionsResult> =>
        c.vpnConnectionsListByVpnGateway(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, gatewayName: p.gatewayName },
          { apiVersion: p.apiVersion }
        ),
    }),
    toolFor(client, {
      name: "vpn_connections_delete",
      description: "Deletes a vpn connection (long running operation).",
      method: "DELETE",
      path: CONNECTION_BASE,
      operationId: "VpnConnections_Delete",
      schema: connectionSchema,
      execute: (c, p) =>
        c.vpnConnectionsDelete(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            gatewayName: p.gatewayName,
            connectionName: p.connectionName,
          },
          { apiVersion: p.apiVersion }
        ),
    }),
    toolFor(client, {
      name: "vpn_connections_get",
      description: "Retrieves the details of a vpn connection.",
      method: "GET",
      path: CONNECTION_BASE,
      operationId: "VpnConnections_Get",
      schema: connectionSchema,
      execute: (c, p): Promise<VpnConnection> =>
        c.vpnConnectionsGet(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            gatewayName: p.gatewayName,
            connectionName: p.connectionName,
          },
          { apiVersion: p.apiVersion }
        ),
    }),
    toolFor(client, {
      name: "vpn_connections_create_or_update",
      description: "Creates a vpn connection to a scalable vpn gateway if it does not exist, else updates it.",
      method: "PUT",
      path: CONNECTION_BASE,
      operationId: "VpnConnections_CreateOrUpdate",
      schema: connectionBodyToolSchema,
      execute: (c, p) =>
        c.vpnConnectionsCreateOrUpdate(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            gatewayName: p.gatewayName,
            connectionName: p.connectionName,
          },
          p.body as VpnConnection,
          { apiVersion: p.apiVersion }
        ),
    }),
    toolFor(client, {
      name: "vpn_sites_list_by_resource_group",
      description: "Lists all the vpnSites in a resource group.",
      method: "GET",
      path: `${RG_BASE}/vpnSites`,
      operationId: "VpnSites_ListByResourceGroup",
      schema: resourceGroupSchema,
      execute: (c, p): Promise<ListVpnSitesResult> =>
        c.vpnSitesListByResourceGroup(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName },
          { apiVersion: p.apiVersion }
        ),
    }),
    toolFor(client, {
      name: "vpn_sites_delete",
      description: "Deletes a VpnSite (long running operation).",
      method: "DELETE",
      path: SITE_BASE,
      operationId: "VpnSites_Delete",
      schema: siteSchema,
      execute: (c, p) =>
        c.vpnSitesDelete(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, vpnSiteName: p.vpnSiteName },
          { apiVersion: p.apiVersion }
        ),
    }),
    toolFor(client, {
      name: "vpn_sites_get",
      description: "Retrieves the details of a VPN site.",
      method: "GET",
      path: SITE_BASE,
      operationId: "VpnSites_Get",
      schema: siteSchema,
      execute: (c, p): Promise<VpnSite> =>
        c.vpnSitesGet(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, vpnSiteName: p.vpnSiteName },
          { apiVersion: p.apiVersion }
        ),
    }),
    toolFor(client, {
      name: "vpn_sites_update_tags",
      description: "Updates VpnSite tags (long running operation).",
      method: "PATCH",
      path: SITE_BASE,
      operationId: "VpnSites_UpdateTags",
      schema: siteTagsToolSchema,
      execute: (c, p) =>
        c.vpnSitesUpdateTags(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, vpnSiteName: p.vpnSiteName },
          p.body as TagsObject,
          { apiVersion: p.apiVersion }
        ),
    }),
    toolFor(client, {
      name: "vpn_sites_create_or_update",
      description: "Creates a VpnSite if it does not exist, else updates the existing one (long running).",
      method: "PUT",
      path: SITE_BASE,
      operationId: "VpnSites_CreateOrUpdate",
      schema: siteBodyToolSchema,
      execute: (c, p) =>
        c.vpnSitesCreateOrUpdate(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, vpnSiteName: p.vpnSiteName },
          p.body as VpnSite,
          { apiVersion: p.apiVersion }
        ),
    }),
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
