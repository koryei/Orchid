import { z } from "zod";
import { NetworkInterfaceClient, type ClientOptions } from "./client.js";

const tagsObjectSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const ipConfigurationPropertiesSchema = z
  .object({
    primary: z.boolean().optional().describe("Whether this is a primary customer address on the network interface."),
    privateIPAddress: z.string().optional().describe("Private IP address of the IP configuration."),
    privateIPAddressVersion: z.enum(["IPv4", "IPv6"]).optional().describe("Whether the IP configuration is IPv4 or IPv6."),
    privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional().describe("How a private IP address is assigned."),
    provisioningState: z.string().optional().describe("The provisioning state of the IP configuration."),
    publicIPAddress: z.object({ id: z.string().optional() }).strict().optional().describe("Reference to a public IP address."),
    subnet: z.object({ id: z.string().optional() }).strict().optional().describe("Reference to a subnet."),
  })
  .strict();

const ipConfigurationSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("The name of the resource that is unique within a resource group."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    properties: ipConfigurationPropertiesSchema.optional().describe("Properties of the IP configuration."),
  })
  .strict();

const networkInterfaceSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    properties: z
      .object({
        enableAcceleratedNetworking: z.boolean().optional().describe("Whether accelerated networking is enabled."),
        enableIPForwarding: z.boolean().optional().describe("Whether IP forwarding is enabled."),
        macAddress: z.string().optional().describe("The MAC address of the network interface."),
        primary: z.boolean().optional().describe("Whether this is a primary network interface on a virtual machine."),
        provisioningState: z.string().optional().describe("The provisioning state of the resource."),
        resourceGuid: z.string().optional().describe("The resource GUID of the network interface."),
        dnsSettings: z
          .object({
            dnsServers: z.array(z.string()).optional().describe("List of DNS server IP addresses."),
            internalDnsNameLabel: z.string().optional().describe("Relative DNS name used for internal communications."),
            internalFqdn: z.string().optional().describe("Fully qualified DNS name."),
          })
          .strict()
          .optional()
          .describe("DNS settings of the network interface."),
        ipConfigurations: z.array(ipConfigurationSchema).optional().describe("A list of IP configurations."),
        networkSecurityGroup: z.object({ id: z.string().optional() }).strict().optional().describe("The network security group."),
        virtualMachine: z.object({ id: z.string().optional() }).strict().optional().describe("The virtual machine."),
      })
      .strict()
      .optional()
      .describe("Network interface properties."),
  })
  .strict();

const subscriptionId = z.string().min(1).describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const networkInterfaceName = z.string().min(1).describe("The name of the network interface.");
const ipConfigurationName = z.string().min(1).describe("The name of the ip configuration.");

const base = { subscriptionId, resourceGroupName, networkInterfaceName };

export const NetworkInterfacesListAllInput = z.object({ subscriptionId }).strict();
export const NetworkInterfacesListInput = z.object({ subscriptionId, resourceGroupName }).strict();
export const NetworkInterfacesDeleteInput = z.object({ ...base }).strict();
export const NetworkInterfacesGetInput = z
  .object({
    ...base,
    expand: z.string().min(1).optional().describe("Expands referenced resources."),
  })
  .strict();
export const NetworkInterfacesUpdateTagsInput = z
  .object({ ...base, body: tagsObjectSchema.describe("Parameters supplied to update network interface tags.") })
  .strict();
export const NetworkInterfacesCreateOrUpdateInput = z
  .object({
    ...base,
    body: networkInterfaceSchema.describe("Parameters supplied to the create or update network interface operation."),
  })
  .strict();
export const NetworkInterfacesListEffectiveNetworkSecurityGroupsInput = z.object({ ...base }).strict();
export const NetworkInterfacesGetEffectiveRouteTableInput = z.object({ ...base }).strict();
export const NetworkInterfaceIpConfigurationsListInput = z.object({ ...base }).strict();
export const NetworkInterfaceIpConfigurationsGetInput = z
  .object({ ...base, ipConfigurationName })
  .strict();
export const NetworkInterfaceLoadBalancersListInput = z.object({ ...base }).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const P = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces";

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new NetworkInterfaceClient(options);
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
      path: P,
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
      path: `${P}/{networkInterfaceName}`,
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
      path: `${P}/{networkInterfaceName}`,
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
      path: `${P}/{networkInterfaceName}`,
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
      path: `${P}/{networkInterfaceName}`,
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
      path: `${P}/{networkInterfaceName}/effectiveNetworkSecurityGroups`,
      operationId: "NetworkInterfaces_ListEffectiveNetworkSecurityGroups",
      inputSchema: NetworkInterfacesListEffectiveNetworkSecurityGroupsInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NetworkInterfacesListEffectiveNetworkSecurityGroupsInput.parse(input);
        return client.listEffectiveNetworkSecurityGroups(parsed);
      },
    },
    {
      name: "network_interfaces_get_effective_route_table",
      description: "Gets all route tables applied to a network interface.",
      method: "POST",
      path: `${P}/{networkInterfaceName}/effectiveRouteTable`,
      operationId: "NetworkInterfaces_GetEffectiveRouteTable",
      inputSchema: NetworkInterfacesGetEffectiveRouteTableInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NetworkInterfacesGetEffectiveRouteTableInput.parse(input);
        return client.getEffectiveRouteTable(parsed);
      },
    },
    {
      name: "network_interface_ip_configurations_list",
      description: "Get all ip configurations in a network interface.",
      method: "GET",
      path: `${P}/{networkInterfaceName}/ipConfigurations`,
      operationId: "NetworkInterfaceIPConfigurations_List",
      inputSchema: NetworkInterfaceIpConfigurationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NetworkInterfaceIpConfigurationsListInput.parse(input);
        return client.listIpConfigurations(parsed);
      },
    },
    {
      name: "network_interface_ip_configurations_get",
      description: "Gets the specified network interface ip configuration.",
      method: "GET",
      path: `${P}/{networkInterfaceName}/ipConfigurations/{ipConfigurationName}`,
      operationId: "NetworkInterfaceIPConfigurations_Get",
      inputSchema: NetworkInterfaceIpConfigurationsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NetworkInterfaceIpConfigurationsGetInput.parse(input);
        return client.getIpConfiguration(parsed);
      },
    },
    {
      name: "network_interface_load_balancers_list",
      description: "List all load balancers in a network interface.",
      method: "GET",
      path: `${P}/{networkInterfaceName}/loadBalancers`,
      operationId: "NetworkInterfaceLoadBalancers_List",
      inputSchema: NetworkInterfaceLoadBalancersListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NetworkInterfaceLoadBalancersListInput.parse(input);
        return client.listLoadBalancers(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
