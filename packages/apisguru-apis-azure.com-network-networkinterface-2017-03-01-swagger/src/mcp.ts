import { z } from "zod";
import { NetworkManagementClient, type ClientOptions } from "./client.js";

const subscriptionIdField = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id. Falls back to the client-configured subscription.");

const resourceGroupNameField = z
  .string()
  .min(1)
  .describe("Name of the resource group that contains the network interface.");

const networkInterfaceNameField = z
  .string()
  .min(1)
  .describe("Name of the network interface resource.");

const resourceRefSchema = z
  .object({ id: z.string().optional() })
  .strict()
  .describe("Reference to another Azure resource by id.");

const dnsSettingsSchema = z
  .object({
    dnsServers: z.array(z.string()).optional(),
    appliedDnsServers: z.array(z.string()).optional(),
    internalDnsNameLabel: z.string().optional(),
    internalFqdn: z.string().optional(),
    internalDomainNameSuffix: z.string().optional(),
  })
  .strict();

const ipConfigurationSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        privateIPAddress: z.string().optional(),
        privateIPAllocationMethod: z.string().optional(),
        privateIPAddressVersion: z.string().optional(),
        primary: z.boolean().optional(),
        provisioningState: z.string().optional(),
        subnet: resourceRefSchema.optional(),
        publicIPAddress: resourceRefSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const NetworkInterfaceBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        dnsSettings: dnsSettingsSchema.optional(),
        enableAcceleratedNetworking: z.boolean().optional(),
        enableIPForwarding: z.boolean().optional(),
        ipConfigurations: z.array(ipConfigurationSchema).optional(),
        macAddress: z.string().optional(),
        networkSecurityGroup: resourceRefSchema.optional(),
        primary: z.boolean().optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
        virtualMachine: resourceRefSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const ListAllInput = z.object({ subscriptionId: subscriptionIdField }).strict();

export const ListInput = z
  .object({ subscriptionId: subscriptionIdField, resourceGroupName: resourceGroupNameField })
  .strict();

export const GetInput = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupNameField,
    networkInterfaceName: networkInterfaceNameField,
    expand: z.string().min(1).optional().describe("Expands referenced resources."),
  })
  .strict();

export const CreateOrUpdateInput = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupNameField,
    networkInterfaceName: networkInterfaceNameField,
    body: NetworkInterfaceBody.describe("Network interface definition to create or update."),
  })
  .strict();

export const DeleteInput = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupNameField,
    networkInterfaceName: networkInterfaceNameField,
  })
  .strict();

export const ListEffectiveNetworkSecurityGroupsInput = DeleteInput;

export const GetEffectiveRouteTableInput = DeleteInput;

export type ListAllInput = z.infer<typeof ListAllInput>;
export type ListInput = z.infer<typeof ListInput>;
export type GetInput = z.infer<typeof GetInput>;
export type CreateOrUpdateInput = z.infer<typeof CreateOrUpdateInput>;
export type DeleteInput = z.infer<typeof DeleteInput>;

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<unknown>;
}

export function createTools(options: ClientOptions = {}): McpTool[] {
  const client = new NetworkManagementClient(options);

  return [
    {
      name: "networkInterfaces_listAll",
      description: "Gets all network interfaces in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces",
      operationId: "NetworkInterfaces_ListAll",
      inputSchema: ListAllInput,
      handler: async (input: unknown) => client.listAll(ListAllInput.parse(input)),
    },
    {
      name: "networkInterfaces_list",
      description: "Gets all network interfaces in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces",
      operationId: "NetworkInterfaces_List",
      inputSchema: ListInput,
      handler: async (input: unknown) => client.list(ListInput.parse(input)),
    },
    {
      name: "networkInterfaces_get",
      description: "Gets information about the specified network interface.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      operationId: "NetworkInterfaces_Get",
      inputSchema: GetInput,
      handler: async (input: unknown) => client.get(GetInput.parse(input)),
    },
    {
      name: "networkInterfaces_createOrUpdate",
      description: "Creates or updates a network interface.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      operationId: "NetworkInterfaces_CreateOrUpdate",
      inputSchema: CreateOrUpdateInput,
      handler: async (input: unknown) => client.createOrUpdate(CreateOrUpdateInput.parse(input)),
    },
    {
      name: "networkInterfaces_delete",
      description: "Deletes the specified network interface.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      operationId: "NetworkInterfaces_Delete",
      inputSchema: DeleteInput,
      handler: async (input: unknown) => client.delete(DeleteInput.parse(input)),
    },
    {
      name: "networkInterfaces_listEffectiveNetworkSecurityGroups",
      description: "Gets all network security groups applied to a network interface.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/effectiveNetworkSecurityGroups",
      operationId: "NetworkInterfaces_ListEffectiveNetworkSecurityGroups",
      inputSchema: ListEffectiveNetworkSecurityGroupsInput,
      handler: async (input: unknown) =>
        client.listEffectiveNetworkSecurityGroups(ListEffectiveNetworkSecurityGroupsInput.parse(input)),
    },
    {
      name: "networkInterfaces_getEffectiveRouteTable",
      description: "Gets all route tables applied to a network interface.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/effectiveRouteTable",
      operationId: "NetworkInterfaces_GetEffectiveRouteTable",
      inputSchema: GetEffectiveRouteTableInput,
      handler: async (input: unknown) =>
        client.getEffectiveRouteTable(GetEffectiveRouteTableInput.parse(input)),
    },
  ];
}

export const MCP_TOOLS: McpTool[] = createTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
