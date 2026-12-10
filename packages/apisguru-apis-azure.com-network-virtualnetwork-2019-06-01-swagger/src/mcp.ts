import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  expandPath,
  type ClientOptions,
  type IPAddressAvailabilityResult,
  type PrepareNetworkPoliciesRequest,
  type ResourceNavigationLinksListResult,
  type ServiceAssociationLinksListResult,
  type Subnet,
  type SubnetListResult,
  type TagsObject,
  type UnprepareNetworkPoliciesRequest,
  type VirtualNetwork,
  type VirtualNetworkListResult,
  type VirtualNetworkListUsageResult,
  type VirtualNetworkPeering,
  type VirtualNetworkPeeringListResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetwork-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const VNET_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}";
const SUBNET_PREFIX = `${VNET_PREFIX}/subnets/{subnetName}`;
const PEERING_PREFIX = `${VNET_PREFIX}/virtualNetworkPeerings/{virtualNetworkPeeringName}`;

const subscriptionId = z.string().min(1).describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const virtualNetworkName = z.string().min(1).describe("The name of the virtual network");
const subnetName = z.string().min(1).describe("The name of the subnet");
const peeringName = z.string().min(1).describe("The name of the virtual network peering");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2019-06-01");
const expand = z.string().min(1).optional().describe("Expands referenced resources");

const subResource = z
  .object({ id: z.string().optional() })
  .describe("Reference to another subresource");

const virtualNetworkBody = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        addressSpace: z.object({ addressPrefixes: z.array(z.string()).optional() }).optional(),
        dhcpOptions: z.object({ dnsServers: z.array(z.string()).optional() }).optional(),
        enableDdosProtection: z.boolean().optional(),
        enableVmProtection: z.boolean().optional(),
        subnets: z.array(z.object({ id: z.string().optional(), name: z.string().optional() })).optional(),
        virtualNetworkPeerings: z.array(z.object({ id: z.string().optional(), name: z.string().optional() })).optional(),
        ddosProtectionPlan: subResource.optional(),
      })
      .optional(),
  })
  .describe("Virtual Network resource payload");

const subnetBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        addressPrefix: z.string().optional(),
        addressPrefixes: z.array(z.string()).optional(),
        privateEndpointNetworkPolicies: z.string().optional(),
        privateLinkServiceNetworkPolicies: z.string().optional(),
        natGateway: subResource.optional(),
        serviceEndpoints: z
          .array(z.object({ service: z.string().optional(), locations: z.array(z.string()).optional() }))
          .optional(),
      })
      .optional(),
  })
  .describe("Subnet resource payload");

const peeringBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        allowForwardedTraffic: z.boolean().optional(),
        allowGatewayTransit: z.boolean().optional(),
        allowVirtualNetworkAccess: z.boolean().optional(),
        useRemoteGateways: z.boolean().optional(),
        remoteVirtualNetwork: subResource.optional(),
        remoteAddressSpace: z.object({ addressPrefixes: z.array(z.string()).optional() }).optional(),
      })
      .optional(),
  })
  .describe("Virtual network peering payload");

const tagsBody = z
  .object({ tags: z.record(z.string()).optional() })
  .describe("Tags object for patch operations");

const prepareBody = z
  .object({
    serviceName: z.string().optional(),
    networkIntentPolicyConfigurations: z
      .array(
        z.object({
          networkIntentPolicyName: z.string().optional(),
          sourceNetworkIntentPolicy: z.object({ id: z.string().optional() }).optional(),
        })
      )
      .optional(),
  })
  .describe("Parameters supplied to prepare subnet by applying network intent policies");

const unprepareBody = z
  .object({ serviceName: z.string().optional() })
  .describe("Parameters supplied to unprepare subnet to remove network intent policies");

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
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
      name: "virtual_networks_list_all",
      description:
        "Gets all virtual networks in a subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
      operationId: "VirtualNetworks_ListAll",
      inputSchema: z.object({ subscriptionId, apiVersion }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, apiVersion }).strict(),
          input,
          async (parsed): Promise<VirtualNetworkListResult> =>
            client.virtualNetworksListAll({ subscriptionId: parsed.subscriptionId }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "virtual_networks_list",
      description: "Gets all virtual networks in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
      operationId: "VirtualNetworks_List",
      inputSchema: z.object({ subscriptionId, resourceGroupName, apiVersion }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, apiVersion }).strict(),
          input,
          async (parsed): Promise<VirtualNetworkListResult> =>
            client.virtualNetworksList(
              { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "virtual_networks_delete",
      description: "Deletes the specified virtual network.",
      method: "DELETE",
      path: VNET_PREFIX,
      operationId: "VirtualNetworks_Delete",
      inputSchema: z.object({ subscriptionId, resourceGroupName, virtualNetworkName, apiVersion }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, virtualNetworkName, apiVersion }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.virtualNetworksDelete(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "virtual_networks_get",
      description: "Gets the specified virtual network by resource group.",
      method: "GET",
      path: VNET_PREFIX,
      operationId: "VirtualNetworks_Get",
      inputSchema: z.object({ subscriptionId, resourceGroupName, virtualNetworkName, expand, apiVersion }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, virtualNetworkName, expand, apiVersion }).strict(),
          input,
          async (parsed): Promise<VirtualNetwork> =>
            client.virtualNetworksGet(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
              },
              { expand: parsed.expand, apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "virtual_networks_update_tags",
      description: "Updates virtual network tags.",
      method: "PATCH",
      path: VNET_PREFIX,
      operationId: "VirtualNetworks_UpdateTags",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkName,
          tags: tagsBody,
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              virtualNetworkName,
              tags: tagsBody,
              apiVersion,
            })
            .strict(),
          input,
          async (parsed): Promise<VirtualNetwork> =>
            client.virtualNetworksUpdateTags(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
              },
              parsed.tags as TagsObject,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "virtual_networks_create_or_update",
      description: "Creates or updates a virtual network in the specified resource group.",
      method: "PUT",
      path: VNET_PREFIX,
      operationId: "VirtualNetworks_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkName,
          body: virtualNetworkBody,
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              virtualNetworkName,
              body: virtualNetworkBody,
              apiVersion,
            })
            .strict(),
          input,
          async (parsed): Promise<VirtualNetwork> =>
            client.virtualNetworksCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
              },
              parsed.body as VirtualNetwork,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "virtual_networks_check_ip_address_availability",
      description: "Checks whether a private IP address is available for use.",
      method: "GET",
      path: `${VNET_PREFIX}/CheckIPAddressAvailability`,
      operationId: "VirtualNetworks_CheckIPAddressAvailability",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkName,
          ipAddress: z.string().min(1).describe("The private IP address to be verified"),
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              virtualNetworkName,
              ipAddress: z.string().min(1),
              apiVersion,
            })
            .strict(),
          input,
          async (parsed): Promise<IPAddressAvailabilityResult> =>
            client.virtualNetworksCheckIpAddressAvailability(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
              },
              { ipAddress: parsed.ipAddress, apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "subnets_list",
      description: "Gets all subnets in a virtual network.",
      method: "GET",
      path: `${VNET_PREFIX}/subnets`,
      operationId: "Subnets_List",
      inputSchema: z.object({ subscriptionId, resourceGroupName, virtualNetworkName, apiVersion }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, virtualNetworkName, apiVersion }).strict(),
          input,
          async (parsed): Promise<SubnetListResult> =>
            client.subnetsList(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "subnets_delete",
      description: "Deletes the specified subnet.",
      method: "DELETE",
      path: SUBNET_PREFIX,
      operationId: "Subnets_Delete",
      inputSchema: z
        .object({ subscriptionId, resourceGroupName, virtualNetworkName, subnetName, apiVersion })
        .strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, virtualNetworkName, subnetName, apiVersion }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.subnetsDelete(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
                subnetName: parsed.subnetName,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "subnets_get",
      description: "Gets the specified subnet by virtual network and resource group.",
      method: "GET",
      path: SUBNET_PREFIX,
      operationId: "Subnets_Get",
      inputSchema: z
        .object({ subscriptionId, resourceGroupName, virtualNetworkName, subnetName, expand, apiVersion })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ subscriptionId, resourceGroupName, virtualNetworkName, subnetName, expand, apiVersion })
            .strict(),
          input,
          async (parsed): Promise<Subnet> =>
            client.subnetsGet(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
                subnetName: parsed.subnetName,
              },
              { expand: parsed.expand, apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "subnets_create_or_update",
      description: "Creates or updates a subnet in the specified virtual network.",
      method: "PUT",
      path: SUBNET_PREFIX,
      operationId: "Subnets_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkName,
          subnetName,
          body: subnetBody,
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              virtualNetworkName,
              subnetName,
              body: subnetBody,
              apiVersion,
            })
            .strict(),
          input,
          async (parsed): Promise<Subnet> =>
            client.subnetsCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
                subnetName: parsed.subnetName,
              },
              parsed.body as Subnet,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "subnets_prepare_network_policies",
      description: "Prepares a subnet by applying network intent policies.",
      method: "POST",
      path: `${SUBNET_PREFIX}/PrepareNetworkPolicies`,
      operationId: "Subnets_PrepareNetworkPolicies",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkName,
          subnetName,
          body: prepareBody,
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              virtualNetworkName,
              subnetName,
              body: prepareBody,
              apiVersion,
            })
            .strict(),
          input,
          async (parsed): Promise<void> =>
            client.subnetsPrepareNetworkPolicies(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
                subnetName: parsed.subnetName,
              },
              parsed.body as PrepareNetworkPoliciesRequest,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "resource_navigation_links_list",
      description: "Gets a list of resource navigation links for a subnet.",
      method: "GET",
      path: `${SUBNET_PREFIX}/ResourceNavigationLinks`,
      operationId: "ResourceNavigationLinks_List",
      inputSchema: z
        .object({ subscriptionId, resourceGroupName, virtualNetworkName, subnetName, apiVersion })
        .strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, virtualNetworkName, subnetName, apiVersion }).strict(),
          input,
          async (parsed): Promise<ResourceNavigationLinksListResult> =>
            client.resourceNavigationLinksList(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
                subnetName: parsed.subnetName,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "service_association_links_list",
      description: "Gets a list of service association links for a subnet.",
      method: "GET",
      path: `${SUBNET_PREFIX}/ServiceAssociationLinks`,
      operationId: "ServiceAssociationLinks_List",
      inputSchema: z
        .object({ subscriptionId, resourceGroupName, virtualNetworkName, subnetName, apiVersion })
        .strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, virtualNetworkName, subnetName, apiVersion }).strict(),
          input,
          async (parsed): Promise<ServiceAssociationLinksListResult> =>
            client.serviceAssociationLinksList(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
                subnetName: parsed.subnetName,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "subnets_unprepare_network_policies",
      description: "Unprepares a subnet by removing network intent policies.",
      method: "POST",
      path: `${SUBNET_PREFIX}/UnprepareNetworkPolicies`,
      operationId: "Subnets_UnprepareNetworkPolicies",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkName,
          subnetName,
          body: unprepareBody,
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              virtualNetworkName,
              subnetName,
              body: unprepareBody,
              apiVersion,
            })
            .strict(),
          input,
          async (parsed): Promise<void> =>
            client.subnetsUnprepareNetworkPolicies(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
                subnetName: parsed.subnetName,
              },
              parsed.body as UnprepareNetworkPoliciesRequest,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "virtual_networks_list_usage",
      description: "Lists usage stats for a virtual network.",
      method: "GET",
      path: `${VNET_PREFIX}/usages`,
      operationId: "VirtualNetworks_ListUsage",
      inputSchema: z.object({ subscriptionId, resourceGroupName, virtualNetworkName, apiVersion }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, virtualNetworkName, apiVersion }).strict(),
          input,
          async (parsed): Promise<VirtualNetworkListUsageResult> =>
            client.virtualNetworksListUsage(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "virtual_network_peerings_list",
      description: "Gets all virtual network peerings in a virtual network.",
      method: "GET",
      path: `${VNET_PREFIX}/virtualNetworkPeerings`,
      operationId: "VirtualNetworkPeerings_List",
      inputSchema: z.object({ subscriptionId, resourceGroupName, virtualNetworkName, apiVersion }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, virtualNetworkName, apiVersion }).strict(),
          input,
          async (parsed): Promise<VirtualNetworkPeeringListResult> =>
            client.virtualNetworkPeeringsList(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "virtual_network_peerings_delete",
      description: "Deletes the specified virtual network peering.",
      method: "DELETE",
      path: PEERING_PREFIX,
      operationId: "VirtualNetworkPeerings_Delete",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkName,
          virtualNetworkPeeringName: peeringName,
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              virtualNetworkName,
              virtualNetworkPeeringName: peeringName,
              apiVersion,
            })
            .strict(),
          input,
          async (parsed): Promise<void> =>
            client.virtualNetworkPeeringsDelete(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
                virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "virtual_network_peerings_get",
      description: "Gets the specified virtual network peering.",
      method: "GET",
      path: PEERING_PREFIX,
      operationId: "VirtualNetworkPeerings_Get",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkName,
          virtualNetworkPeeringName: peeringName,
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              virtualNetworkName,
              virtualNetworkPeeringName: peeringName,
              apiVersion,
            })
            .strict(),
          input,
          async (parsed): Promise<VirtualNetworkPeering> =>
            client.virtualNetworkPeeringsGet(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
                virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "virtual_network_peerings_create_or_update",
      description: "Creates or updates a peering in the specified virtual network.",
      method: "PUT",
      path: PEERING_PREFIX,
      operationId: "VirtualNetworkPeerings_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          virtualNetworkName,
          virtualNetworkPeeringName: peeringName,
          body: peeringBody,
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              virtualNetworkName,
              virtualNetworkPeeringName: peeringName,
              body: peeringBody,
              apiVersion,
            })
            .strict(),
          input,
          async (parsed): Promise<VirtualNetworkPeering> =>
            client.virtualNetworkPeeringsCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
                virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
              },
              parsed.body as VirtualNetworkPeering,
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

/** Re-exported path expander so MCP consumers can resolve templated paths. */
export { expandPath };

export type { ClientOptions };
