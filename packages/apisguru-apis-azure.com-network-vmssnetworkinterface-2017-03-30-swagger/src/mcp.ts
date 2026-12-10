import { z } from "zod";
import { NetworkInterfacesClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const virtualMachineScaleSetName = z.string().min(1).describe("The name of the virtual machine scale set.");
const virtualmachineIndex = z.string().min(1).describe("The virtual machine index.");
const networkInterfaceName = z.string().min(1).describe("The name of the network interface.");
const ipConfigurationName = z.string().min(1).describe("The name of the ip configuration.");
const expand = z.string().min(1).optional().describe("Expands referenced resources.");

const scaleSetScope = { subscriptionId, resourceGroupName, virtualMachineScaleSetName };
const vmScope = { ...scaleSetScope, virtualmachineIndex };
const nicScope = { ...vmScope, networkInterfaceName };

export const ListVmssNetworkInterfacesInput = z.object(scaleSetScope).strict();
export const ListVmssVmNetworkInterfacesInput = z.object(vmScope).strict();
export const GetVmssNetworkInterfaceInput = z.object({ ...nicScope, expand }).strict();
export const ListVmssIpConfigurationsInput = z.object({ ...nicScope, expand }).strict();
export const GetVmssIpConfigurationInput = z
  .object({ ...nicScope, ipConfigurationName, expand })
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

const SCALE_SET_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}";

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new NetworkInterfacesClient(options);
  return [
    {
      name: "network_interfaces_list_virtual_machine_scale_set_network_interfaces",
      description: "Gets all network interfaces in a virtual machine scale set.",
      method: "GET",
      path: `${SCALE_SET_PREFIX}/networkInterfaces`,
      operationId: "NetworkInterfaces_ListVirtualMachineScaleSetNetworkInterfaces",
      inputSchema: ListVmssNetworkInterfacesInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ListVmssNetworkInterfacesInput.parse(input);
        return client.listVirtualMachineScaleSetNetworkInterfaces(parsed);
      },
    },
    {
      name: "network_interfaces_list_virtual_machine_scale_set_vm_network_interfaces",
      description: "Gets information about all network interfaces in a virtual machine in a virtual machine scale set.",
      method: "GET",
      path: `${SCALE_SET_PREFIX}/virtualMachines/{virtualmachineIndex}/networkInterfaces`,
      operationId: "NetworkInterfaces_ListVirtualMachineScaleSetVMNetworkInterfaces",
      inputSchema: ListVmssVmNetworkInterfacesInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ListVmssVmNetworkInterfacesInput.parse(input);
        return client.listVirtualMachineScaleSetVMNetworkInterfaces(parsed);
      },
    },
    {
      name: "network_interfaces_get_virtual_machine_scale_set_network_interface",
      description: "Get the specified network interface in a virtual machine scale set.",
      method: "GET",
      path: `${SCALE_SET_PREFIX}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}`,
      operationId: "NetworkInterfaces_GetVirtualMachineScaleSetNetworkInterface",
      inputSchema: GetVmssNetworkInterfaceInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = GetVmssNetworkInterfaceInput.parse(input);
        return client.getVirtualMachineScaleSetNetworkInterface(parsed);
      },
    },
    {
      name: "network_interfaces_list_virtual_machine_scale_set_ip_configurations",
      description: "Get the specified network interface ip configuration in a virtual machine scale set.",
      method: "GET",
      path: `${SCALE_SET_PREFIX}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}/ipConfigurations`,
      operationId: "NetworkInterfaces_ListVirtualMachineScaleSetIpConfigurations",
      inputSchema: ListVmssIpConfigurationsInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ListVmssIpConfigurationsInput.parse(input);
        return client.listVirtualMachineScaleSetIpConfigurations(parsed);
      },
    },
    {
      name: "network_interfaces_get_virtual_machine_scale_set_ip_configuration",
      description: "Get the specified network interface ip configuration in a virtual machine scale set.",
      method: "GET",
      path: `${SCALE_SET_PREFIX}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}/ipConfigurations/{ipConfigurationName}`,
      operationId: "NetworkInterfaces_GetVirtualMachineScaleSetIpConfiguration",
      inputSchema: GetVmssIpConfigurationInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = GetVmssIpConfigurationInput.parse(input);
        return client.getVirtualMachineScaleSetIpConfiguration(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
