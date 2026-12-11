import { z } from "zod";
import {
  OrchidClient,
  type IPAddressAvailabilityResult,
  type ResourceNavigationLinksListResult,
  type ServiceAssociationLinksListResult,
  type Subnet,
  type SubnetListResult,
  type TagsObject,
  type VirtualNetwork,
  type VirtualNetworkListResult,
  type VirtualNetworkListUsageResult,
  type VirtualNetworkPeering,
  type VirtualNetworkPeeringListResult,
} from "./client";
import {
  run,
  schemas,
  type McpTextContent,
  type McpToolResult,
} from "./mcp-schemas";

export {
  MAX_TOOL_PAYLOAD_CHARS,
  errorResult,
  type McpTextContent,
  type McpToolResult,
} from "./mcp-schemas";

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

/** Semantic MCP server exposing every operation of the Virtual Network API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetwork-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const VNETS_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks";
const VNET_PATH = `${VNETS_PATH}/{virtualNetworkName}`;
const SUBNETS_PATH = `${VNET_PATH}/subnets`;
const SUBNET_PATH = `${SUBNETS_PATH}/{subnetName}`;
const PEERINGS_PATH = `${VNET_PATH}/virtualNetworkPeerings`;
const PEERING_PATH = `${PEERINGS_PATH}/{virtualNetworkPeeringName}`;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "virtual_networks_list_all",
      description: `Gets all virtual networks in a subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks.`,
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
      operationId: "VirtualNetworks_ListAll",
      inputSchema: schemas.subscriptionScope,
      handler: (input) =>
        run(
          schemas.subscriptionScope,
          input,
          async (parsed): Promise<VirtualNetworkListResult> =>
            client.virtualNetworksListAll({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "virtual_networks_list",
      description: `Gets all virtual networks in a resource group from GET ${VNETS_PATH}.`,
      method: "GET",
      path: VNETS_PATH,
      operationId: "VirtualNetworks_List",
      inputSchema: schemas.resourceGroupScope,
      handler: (input) =>
        run(
          schemas.resourceGroupScope,
          input,
          async (parsed): Promise<VirtualNetworkListResult> =>
            client.virtualNetworksList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "virtual_networks_get",
      description: `Gets the specified virtual network by resource group from GET ${VNET_PATH}.`,
      method: "GET",
      path: VNET_PATH,
      operationId: "VirtualNetworks_Get",
      inputSchema: schemas.vnetGet,
      handler: (input) =>
        run(schemas.vnetGet, input, async (parsed): Promise<VirtualNetwork> =>
          client.virtualNetworksGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            expand: parsed.expand,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_networks_create_or_update",
      description: `Creates or updates a virtual network in the specified resource group from PUT ${VNET_PATH}.`,
      method: "PUT",
      path: VNET_PATH,
      operationId: "VirtualNetworks_CreateOrUpdate",
      inputSchema: schemas.vnetBodyArgs,
      handler: (input) =>
        run(schemas.vnetBodyArgs, input, async (parsed): Promise<VirtualNetwork> =>
          client.virtualNetworksCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as VirtualNetwork
          )
        ),
    },
    {
      name: "virtual_networks_update_tags",
      description: `Updates virtual network tags from PATCH ${VNET_PATH}.`,
      method: "PATCH",
      path: VNET_PATH,
      operationId: "VirtualNetworks_UpdateTags",
      inputSchema: schemas.vnetTags,
      handler: (input) =>
        run(schemas.vnetTags, input, async (parsed): Promise<VirtualNetwork> =>
          client.virtualNetworksUpdateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as TagsObject
          )
        ),
    },
    {
      name: "virtual_networks_delete",
      description: `Deletes the specified virtual network from DELETE ${VNET_PATH}.`,
      method: "DELETE",
      path: VNET_PATH,
      operationId: "VirtualNetworks_Delete",
      inputSchema: schemas.vnetScope,
      handler: (input) =>
        run(schemas.vnetScope, input, async (parsed): Promise<undefined> =>
          client.virtualNetworksDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_networks_check_ip_address_availability",
      description: `Checks whether a private IP address is available for use from GET ${VNET_PATH}/CheckIPAddressAvailability.`,
      method: "GET",
      path: `${VNET_PATH}/CheckIPAddressAvailability`,
      operationId: "VirtualNetworks_CheckIPAddressAvailability",
      inputSchema: schemas.vnetCheckIp,
      handler: (input) =>
        run(schemas.vnetCheckIp, input, async (parsed): Promise<IPAddressAvailabilityResult> =>
          client.virtualNetworksCheckIPAddressAvailability({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            ipAddress: parsed.ipAddress,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_networks_list_usage",
      description: `Lists usage stats from GET ${VNET_PATH}/usages.`,
      method: "GET",
      path: `${VNET_PATH}/usages`,
      operationId: "VirtualNetworks_ListUsage",
      inputSchema: schemas.vnetScope,
      handler: (input) =>
        run(schemas.vnetScope, input, async (parsed): Promise<VirtualNetworkListUsageResult> =>
          client.virtualNetworksListUsage({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "subnets_list",
      description: `Gets all subnets in a virtual network from GET ${SUBNETS_PATH}.`,
      method: "GET",
      path: SUBNETS_PATH,
      operationId: "Subnets_List",
      inputSchema: schemas.vnetScope,
      handler: (input) =>
        run(schemas.vnetScope, input, async (parsed): Promise<SubnetListResult> =>
          client.subnetsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "subnets_get",
      description: `Gets the specified subnet by virtual network and resource group from GET ${SUBNET_PATH}.`,
      method: "GET",
      path: SUBNET_PATH,
      operationId: "Subnets_Get",
      inputSchema: schemas.subnetGet,
      handler: (input) =>
        run(schemas.subnetGet, input, async (parsed): Promise<Subnet> =>
          client.subnetsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            subnetName: parsed.subnetName,
            expand: parsed.expand,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "subnets_create_or_update",
      description: `Creates or updates a subnet in the specified virtual network from PUT ${SUBNET_PATH}.`,
      method: "PUT",
      path: SUBNET_PATH,
      operationId: "Subnets_CreateOrUpdate",
      inputSchema: schemas.subnetBodyArgs,
      handler: (input) =>
        run(schemas.subnetBodyArgs, input, async (parsed): Promise<Subnet> =>
          client.subnetsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              subnetName: parsed.subnetName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as Subnet
          )
        ),
    },
    {
      name: "subnets_delete",
      description: `Deletes the specified subnet from DELETE ${SUBNET_PATH}.`,
      method: "DELETE",
      path: SUBNET_PATH,
      operationId: "Subnets_Delete",
      inputSchema: schemas.subnetScope,
      handler: (input) =>
        run(schemas.subnetScope, input, async (parsed): Promise<undefined> =>
          client.subnetsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            subnetName: parsed.subnetName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "subnets_prepare_network_policies",
      description: `Prepares a subnet by applying network intent policies from POST ${SUBNET_PATH}/PrepareNetworkPolicies.`,
      method: "POST",
      path: `${SUBNET_PATH}/PrepareNetworkPolicies`,
      operationId: "Subnets_PrepareNetworkPolicies",
      inputSchema: schemas.preparePolicies,
      handler: (input) =>
        run(schemas.preparePolicies, input, async (parsed): Promise<undefined> =>
          client.subnetsPrepareNetworkPolicies(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              subnetName: parsed.subnetName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "subnets_unprepare_network_policies",
      description: `Unprepares a subnet by removing network intent policies from POST ${SUBNET_PATH}/UnprepareNetworkPolicies.`,
      method: "POST",
      path: `${SUBNET_PATH}/UnprepareNetworkPolicies`,
      operationId: "Subnets_UnprepareNetworkPolicies",
      inputSchema: schemas.unpreparePolicies,
      handler: (input) =>
        run(schemas.unpreparePolicies, input, async (parsed): Promise<undefined> =>
          client.subnetsUnprepareNetworkPolicies(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              subnetName: parsed.subnetName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "resource_navigation_links_list",
      description: `Gets a list of resource navigation links for a subnet from GET ${SUBNET_PATH}/ResourceNavigationLinks.`,
      method: "GET",
      path: `${SUBNET_PATH}/ResourceNavigationLinks`,
      operationId: "ResourceNavigationLinks_List",
      inputSchema: schemas.subnetScope,
      handler: (input) =>
        run(
          schemas.subnetScope,
          input,
          async (parsed): Promise<ResourceNavigationLinksListResult> =>
            client.resourceNavigationLinksList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              subnetName: parsed.subnetName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "service_association_links_list",
      description: `Gets a list of service association links for a subnet from GET ${SUBNET_PATH}/ServiceAssociationLinks.`,
      method: "GET",
      path: `${SUBNET_PATH}/ServiceAssociationLinks`,
      operationId: "ServiceAssociationLinks_List",
      inputSchema: schemas.subnetScope,
      handler: (input) =>
        run(
          schemas.subnetScope,
          input,
          async (parsed): Promise<ServiceAssociationLinksListResult> =>
            client.serviceAssociationLinksList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              subnetName: parsed.subnetName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "virtual_network_peerings_list",
      description: `Gets all virtual network peerings in a virtual network from GET ${PEERINGS_PATH}.`,
      method: "GET",
      path: PEERINGS_PATH,
      operationId: "VirtualNetworkPeerings_List",
      inputSchema: schemas.vnetScope,
      handler: (input) =>
        run(
          schemas.vnetScope,
          input,
          async (parsed): Promise<VirtualNetworkPeeringListResult> =>
            client.virtualNetworkPeeringsList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "virtual_network_peerings_get",
      description: `Gets the specified virtual network peering from GET ${PEERING_PATH}.`,
      method: "GET",
      path: PEERING_PATH,
      operationId: "VirtualNetworkPeerings_Get",
      inputSchema: schemas.peeringScope,
      handler: (input) =>
        run(schemas.peeringScope, input, async (parsed): Promise<VirtualNetworkPeering> =>
          client.virtualNetworkPeeringsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_network_peerings_create_or_update",
      description: `Creates or updates a peering in the specified virtual network from PUT ${PEERING_PATH}.`,
      method: "PUT",
      path: PEERING_PATH,
      operationId: "VirtualNetworkPeerings_CreateOrUpdate",
      inputSchema: schemas.peeringBodyArgs,
      handler: (input) =>
        run(
          schemas.peeringBodyArgs,
          input,
          async (parsed): Promise<VirtualNetworkPeering> =>
            client.virtualNetworkPeeringsCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
                virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body as VirtualNetworkPeering
            )
        ),
    },
    {
      name: "virtual_network_peerings_delete",
      description: `Deletes the specified virtual network peering from DELETE ${PEERING_PATH}.`,
      method: "DELETE",
      path: PEERING_PATH,
      operationId: "VirtualNetworkPeerings_Delete",
      inputSchema: schemas.peeringScope,
      handler: (input) =>
        run(schemas.peeringScope, input, async (parsed): Promise<undefined> =>
          client.virtualNetworkPeeringsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
            apiVersion: parsed.apiVersion,
          })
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
        return { content: [{ type: "text", text: `Unknown tool: ${redactToolName(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool names are opaque identifiers; never echo control characters back. */
function redactToolName(name: string): string {
  return name.replace(/[^\w.-]/g, "_").slice(0, 64);
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { McpTextContent as McpText };
