import { z } from "zod";
import { VirtualNetworkClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const virtualNetworkName = z.string().min(1).describe("The name of the virtual network.");
const subnetName = z.string().min(1).describe("The name of the subnet.");
const virtualNetworkPeeringName = z.string().min(1).describe("The name of the virtual network peering.");
const expand = z.string().min(1).optional().describe("Expands referenced resources.");

const tagsObjectSchema = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags.") })
  .strict();

const addressSpaceSchema = z
  .object({ addressPrefixes: z.array(z.string()).optional().describe("A list of address blocks in CIDR notation.") })
  .strict();

const dhcpOptionsSchema = z
  .object({ dnsServers: z.array(z.string()).optional().describe("The list of DNS server IP addresses.") })
  .strict();

const subResourceSchema = z.object({ id: z.string().optional().describe("Resource ID.") }).strict();

const serviceEndpointSchema = z
  .object({
    locations: z.array(z.string()).optional().describe("A list of locations."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    service: z.string().optional().describe("The type of the endpoint service."),
  })
  .strict();

const delegationSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("The name of the delegation."),
    properties: z
      .object({
        actions: z.array(z.string()).optional().describe("Actions permitted to the service upon delegation."),
        provisioningState: z.string().optional().describe("The provisioning state of the resource."),
        serviceName: z.string().optional().describe("The name of the delegated service."),
      })
      .strict()
      .optional(),
  })
  .strict();

const subnetPropertiesSchema = z
  .object({
    addressPrefix: z.string().optional().describe("The address prefix for the subnet."),
    addressPrefixes: z.array(z.string()).optional().describe("List of address prefixes for the subnet."),
    delegations: z.array(delegationSchema).optional().describe("References to delegations on the subnet."),
    networkSecurityGroup: subResourceSchema.optional(),
    provisioningState: z.string().optional(),
    purpose: z.string().optional(),
    routeTable: subResourceSchema.optional(),
    serviceEndpointPolicies: z.array(subResourceSchema).optional(),
    serviceEndpoints: z.array(serviceEndpointSchema).optional(),
  })
  .strict();

const subnetSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("The name of the subnet."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    properties: subnetPropertiesSchema.optional(),
  })
  .strict();

const peeringPropertiesSchema = z
  .object({
    allowForwardedTraffic: z.boolean().optional(),
    allowGatewayTransit: z.boolean().optional(),
    allowVirtualNetworkAccess: z.boolean().optional(),
    peeringState: z.enum(["Initiated", "Connected", "Disconnected"]).optional(),
    provisioningState: z.string().optional(),
    remoteAddressSpace: addressSpaceSchema.optional(),
    remoteVirtualNetwork: subResourceSchema.optional(),
    useRemoteGateways: z.boolean().optional(),
  })
  .strict();

const peeringSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("The name of the peering."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    properties: peeringPropertiesSchema.optional(),
  })
  .strict();

const virtualNetworkPropertiesSchema = z
  .object({
    addressSpace: addressSpaceSchema.optional(),
    ddosProtectionPlan: subResourceSchema.optional(),
    dhcpOptions: dhcpOptionsSchema.optional(),
    enableDdosProtection: z.boolean().optional(),
    enableVmProtection: z.boolean().optional(),
    provisioningState: z.string().optional(),
    resourceGuid: z.string().optional(),
    subnets: z.array(subnetSchema).optional(),
    virtualNetworkPeerings: z.array(peeringSchema).optional(),
  })
  .strict();

const virtualNetworkSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    properties: virtualNetworkPropertiesSchema.optional(),
  })
  .strict();

export const VirtualNetworksListAllInput = z.object({ subscriptionId }).strict();
export const VirtualNetworksListInput = z.object({ subscriptionId, resourceGroupName }).strict();
export const VirtualNetworksDeleteInput = z
  .object({ subscriptionId, resourceGroupName, virtualNetworkName })
  .strict();
export const VirtualNetworksGetInput = z
  .object({ subscriptionId, resourceGroupName, virtualNetworkName, expand })
  .strict();
export const VirtualNetworksUpdateTagsInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    virtualNetworkName,
    body: tagsObjectSchema.describe("Parameters supplied to update virtual network tags."),
  })
  .strict();
export const VirtualNetworksCreateOrUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    virtualNetworkName,
    body: virtualNetworkSchema.describe("Parameters supplied to the create or update virtual network operation."),
  })
  .strict();
export const VirtualNetworksCheckIPAddressAvailabilityInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    virtualNetworkName,
    ipAddress: z.string().min(1).describe("The private IP address to be verified."),
  })
  .strict();
export const SubnetsListInput = z.object({ subscriptionId, resourceGroupName, virtualNetworkName }).strict();
export const SubnetsDeleteInput = z
  .object({ subscriptionId, resourceGroupName, virtualNetworkName, subnetName })
  .strict();
export const SubnetsGetInput = z
  .object({ subscriptionId, resourceGroupName, virtualNetworkName, subnetName, expand })
  .strict();
export const SubnetsCreateOrUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    virtualNetworkName,
    subnetName,
    body: subnetSchema.describe("Parameters supplied to the create or update subnet operation."),
  })
  .strict();
export const VirtualNetworksListUsageInput = z
  .object({ subscriptionId, resourceGroupName, virtualNetworkName })
  .strict();
export const VirtualNetworkPeeringsListInput = z
  .object({ subscriptionId, resourceGroupName, virtualNetworkName })
  .strict();
export const VirtualNetworkPeeringsDeleteInput = z
  .object({ subscriptionId, resourceGroupName, virtualNetworkName, virtualNetworkPeeringName })
  .strict();
export const VirtualNetworkPeeringsGetInput = z
  .object({ subscriptionId, resourceGroupName, virtualNetworkName, virtualNetworkPeeringName })
  .strict();
export const VirtualNetworkPeeringsCreateOrUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    virtualNetworkName,
    virtualNetworkPeeringName,
    body: peeringSchema.describe("Parameters supplied to the create or update virtual network peering operation."),
  })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new VirtualNetworkClient(options);
  return [
    {
      name: "virtual_networks_list_all",
      description: "Gets all virtual networks in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
      operationId: "VirtualNetworks_ListAll",
      inputSchema: VirtualNetworksListAllInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualNetworksListAllInput.parse(input);
        return client.listAllVirtualNetworks(parsed);
      },
    },
    {
      name: "virtual_networks_list",
      description: "Gets all virtual networks in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
      operationId: "VirtualNetworks_List",
      inputSchema: VirtualNetworksListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualNetworksListInput.parse(input);
        return client.listVirtualNetworks(parsed);
      },
    },
    {
      name: "virtual_networks_delete",
      description: "Deletes the specified virtual network.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      operationId: "VirtualNetworks_Delete",
      inputSchema: VirtualNetworksDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualNetworksDeleteInput.parse(input);
        await client.deleteVirtualNetwork(parsed);
        return { deleted: true };
      },
    },
    {
      name: "virtual_networks_get",
      description: "Gets the specified virtual network by resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      operationId: "VirtualNetworks_Get",
      inputSchema: VirtualNetworksGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualNetworksGetInput.parse(input);
        return client.getVirtualNetwork(parsed);
      },
    },
    {
      name: "virtual_networks_update_tags",
      description: "Updates a virtual network tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      operationId: "VirtualNetworks_UpdateTags",
      inputSchema: VirtualNetworksUpdateTagsInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualNetworksUpdateTagsInput.parse(input);
        return client.updateVirtualNetworkTags(parsed);
      },
    },
    {
      name: "virtual_networks_create_or_update",
      description: "Creates or updates a virtual network in the specified resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      operationId: "VirtualNetworks_CreateOrUpdate",
      inputSchema: VirtualNetworksCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualNetworksCreateOrUpdateInput.parse(input);
        return client.createOrUpdateVirtualNetwork(parsed);
      },
    },
    {
      name: "virtual_networks_check_ip_address_availability",
      description: "Checks whether a private IP address is available for use.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability",
      operationId: "VirtualNetworks_CheckIPAddressAvailability",
      inputSchema: VirtualNetworksCheckIPAddressAvailabilityInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualNetworksCheckIPAddressAvailabilityInput.parse(input);
        return client.checkIPAddressAvailability(parsed);
      },
    },
    {
      name: "subnets_list",
      description: "Gets all subnets in a virtual network.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets",
      operationId: "Subnets_List",
      inputSchema: SubnetsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SubnetsListInput.parse(input);
        return client.listSubnets(parsed);
      },
    },
    {
      name: "subnets_delete",
      description: "Deletes the specified subnet.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      operationId: "Subnets_Delete",
      inputSchema: SubnetsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SubnetsDeleteInput.parse(input);
        await client.deleteSubnet(parsed);
        return { deleted: true };
      },
    },
    {
      name: "subnets_get",
      description: "Gets the specified subnet by virtual network and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      operationId: "Subnets_Get",
      inputSchema: SubnetsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SubnetsGetInput.parse(input);
        return client.getSubnet(parsed);
      },
    },
    {
      name: "subnets_create_or_update",
      description: "Creates or updates a subnet in the specified virtual network.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      operationId: "Subnets_CreateOrUpdate",
      inputSchema: SubnetsCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SubnetsCreateOrUpdateInput.parse(input);
        return client.createOrUpdateSubnet(parsed);
      },
    },
    {
      name: "virtual_networks_list_usage",
      description: "Lists usage stats for a virtual network.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/usages",
      operationId: "VirtualNetworks_ListUsage",
      inputSchema: VirtualNetworksListUsageInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualNetworksListUsageInput.parse(input);
        return client.listVirtualNetworkUsage(parsed);
      },
    },
    {
      name: "virtual_network_peerings_list",
      description: "Gets all virtual network peerings in a virtual network.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings",
      operationId: "VirtualNetworkPeerings_List",
      inputSchema: VirtualNetworkPeeringsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualNetworkPeeringsListInput.parse(input);
        return client.listVirtualNetworkPeerings(parsed);
      },
    },
    {
      name: "virtual_network_peerings_delete",
      description: "Deletes the specified virtual network peering.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      operationId: "VirtualNetworkPeerings_Delete",
      inputSchema: VirtualNetworkPeeringsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualNetworkPeeringsDeleteInput.parse(input);
        await client.deleteVirtualNetworkPeering(parsed);
        return { deleted: true };
      },
    },
    {
      name: "virtual_network_peerings_get",
      description: "Gets the specified virtual network peering.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      operationId: "VirtualNetworkPeerings_Get",
      inputSchema: VirtualNetworkPeeringsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualNetworkPeeringsGetInput.parse(input);
        return client.getVirtualNetworkPeering(parsed);
      },
    },
    {
      name: "virtual_network_peerings_create_or_update",
      description: "Creates or updates a peering in the specified virtual network.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      operationId: "VirtualNetworkPeerings_CreateOrUpdate",
      inputSchema: VirtualNetworkPeeringsCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualNetworkPeeringsCreateOrUpdateInput.parse(input);
        return client.createOrUpdateVirtualNetworkPeering(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
