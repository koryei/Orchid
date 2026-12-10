import { z } from "zod";
import { NetworkInterfacesClient, type ClientOptions } from "./client.js";

const tagsSchema = z.record(z.string()).describe("Resource tags as key/value pairs.");

const subResourceSchema = z
  .object({ id: z.string().optional().describe("Resource ID.") })
  .strict();

const ipConfigurationSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    primary: z.boolean().optional(),
    privateIPAddress: z.string().optional(),
    privateIPAddressVersion: z.enum(["IPv4", "IPv6"]).optional(),
    privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
    provisioningState: z.string().optional(),
    subnet: subResourceSchema.optional(),
    publicIPAddress: subResourceSchema.optional(),
  })
  .strict();

const networkInterfaceSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: tagsSchema.optional(),
    type: z.string().optional().describe("Resource type."),
    etag: z.string().optional(),
    properties: z
      .object({
        dnsSettings: z
          .object({
            appliedDnsServers: z.array(z.string()).optional(),
            dnsServers: z.array(z.string()).optional(),
            internalDnsNameLabel: z.string().optional(),
            internalDomainNameSuffix: z.string().optional(),
            internalFqdn: z.string().optional(),
          })
          .strict()
          .optional(),
        enableAcceleratedNetworking: z.boolean().optional(),
        enableIPForwarding: z.boolean().optional(),
        ipConfigurations: z.array(ipConfigurationSchema).optional(),
        macAddress: z.string().optional(),
        networkSecurityGroup: subResourceSchema.optional(),
        primary: z.boolean().optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
        virtualMachine: subResourceSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const tagsObjectSchema = z.object({ tags: tagsSchema.optional() }).strict();

const subscriptionId = z.string().min(1).describe("The Azure subscription credentials which uniquely identify the subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const networkInterfaceName = z.string().min(1).describe("The name of the network interface.");
const ipConfigurationName = z.string().min(1).describe("The name of the ip configuration.");

export const NetworkInterfacesListAllInput = z.object({ subscriptionId }).strict();
export const NetworkInterfacesListInput = z.object({ subscriptionId, resourceGroupName }).strict();
export const NetworkInterfacesDeleteInput = z
  .object({ subscriptionId, resourceGroupName, networkInterfaceName })
  .strict();
export const NetworkInterfacesGetInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    networkInterfaceName,
    expand: z.string().min(1).optional().describe("Expands referenced resources."),
  })
  .strict();
export const NetworkInterfacesUpdateTagsInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    networkInterfaceName,
    body: tagsObjectSchema.describe("Parameters supplied to update network interface tags."),
  })
  .strict();
export const NetworkInterfacesCreateOrUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    networkInterfaceName,
    body: networkInterfaceSchema.describe("Parameters supplied to the create or update network interface operation."),
  })
  .strict();
export const EffectiveNetworkSecurityGroupsInput = z
  .object({ subscriptionId, resourceGroupName, networkInterfaceName })
  .strict();
export const EffectiveRouteTableInput = z
  .object({ subscriptionId, resourceGroupName, networkInterfaceName })
  .strict();
export const IPConfigurationsListInput = z
  .object({ subscriptionId, resourceGroupName, networkInterfaceName })
  .strict();
export const IPConfigurationsGetInput = z
  .object({ subscriptionId, resourceGroupName, networkInterfaceName, ipConfigurationName })
  .strict();
export const LoadBalancersListInput = z
  .object({ subscriptionId, resourceGroupName, networkInterfaceName })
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

const NIC = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}";

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new NetworkInterfacesClient(options);
  return [
    {
      name: "network_interfaces_list_all",
      description: "Gets all network interfaces in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces",
      operationId: "NetworkInterfaces_ListAll",
      inputSchema: NetworkInterfacesListAllInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NetworkInterfacesListAllInput.parse(input);
        return client.listAllNetworkInterfaces(parsed);
      },
    },
    {
      name: "network_interfaces_list",
      description: "Gets all network interfaces in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces",
      operationId: "NetworkInterfaces_List",
      inputSchema: NetworkInterfacesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NetworkInterfacesListInput.parse(input);
        return client.listNetworkInterfaces(parsed);
      },
    },
    {
      name: "network_interfaces_delete",
      description: "Deletes the specified network interface.",
      method: "DELETE",
      path: NIC,
      operationId: "NetworkInterfaces_Delete",
      inputSchema: NetworkInterfacesDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NetworkInterfacesDeleteInput.parse(input);
        await client.deleteNetworkInterface(parsed);
        return { deleted: true };
      },
    },
    {
      name: "network_interfaces_get",
      description: "Gets information about the specified network interface.",
      method: "GET",
      path: NIC,
      operationId: "NetworkInterfaces_Get",
      inputSchema: NetworkInterfacesGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NetworkInterfacesGetInput.parse(input);
        return client.getNetworkInterface(parsed);
      },
    },
    {
      name: "network_interfaces_update_tags",
      description: "Updates a network interface tags.",
      method: "PATCH",
      path: NIC,
      operationId: "NetworkInterfaces_UpdateTags",
      inputSchema: NetworkInterfacesUpdateTagsInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NetworkInterfacesUpdateTagsInput.parse(input);
        return client.updateNetworkInterfaceTags(parsed);
      },
    },
    {
      name: "network_interfaces_create_or_update",
      description: "Creates or updates a network interface.",
      method: "PUT",
      path: NIC,
      operationId: "NetworkInterfaces_CreateOrUpdate",
      inputSchema: NetworkInterfacesCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NetworkInterfacesCreateOrUpdateInput.parse(input);
        return client.createOrUpdateNetworkInterface(parsed);
      },
    },
    {
      name: "network_interfaces_list_effective_network_security_groups",
      description: "Gets all network security groups applied to a network interface.",
      method: "POST",
      path: `${NIC}/effectiveNetworkSecurityGroups`,
      operationId: "NetworkInterfaces_ListEffectiveNetworkSecurityGroups",
      inputSchema: EffectiveNetworkSecurityGroupsInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = EffectiveNetworkSecurityGroupsInput.parse(input);
        return client.listEffectiveNetworkSecurityGroups(parsed);
      },
    },
    {
      name: "network_interfaces_get_effective_route_table",
      description: "Gets all route tables applied to a network interface.",
      method: "POST",
      path: `${NIC}/effectiveRouteTable`,
      operationId: "NetworkInterfaces_GetEffectiveRouteTable",
      inputSchema: EffectiveRouteTableInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = EffectiveRouteTableInput.parse(input);
        return client.getEffectiveRouteTable(parsed);
      },
    },
    {
      name: "network_interface_ip_configurations_list",
      description: "Get all ip configurations in a network interface.",
      method: "GET",
      path: `${NIC}/ipConfigurations`,
      operationId: "NetworkInterfaceIPConfigurations_List",
      inputSchema: IPConfigurationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = IPConfigurationsListInput.parse(input);
        return client.listIPConfigurations(parsed);
      },
    },
    {
      name: "network_interface_ip_configurations_get",
      description: "Gets the specified network interface ip configuration.",
      method: "GET",
      path: `${NIC}/ipConfigurations/{ipConfigurationName}`,
      operationId: "NetworkInterfaceIPConfigurations_Get",
      inputSchema: IPConfigurationsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = IPConfigurationsGetInput.parse(input);
        return client.getIPConfiguration(parsed);
      },
    },
    {
      name: "network_interface_load_balancers_list",
      description: "List all load balancers in a network interface.",
      method: "GET",
      path: `${NIC}/loadBalancers`,
      operationId: "NetworkInterfaceLoadBalancers_List",
      inputSchema: LoadBalancersListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = LoadBalancersListInput.parse(input);
        return client.listLoadBalancers(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
