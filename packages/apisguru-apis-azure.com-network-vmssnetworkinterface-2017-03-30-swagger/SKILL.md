---
name: apisguru-apis-azure-com-network-vmssnetworkinterface-2017-0a6c7
description: Call the NetworkManagementClient API (version 2017-03-30, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-vmssnetworkinterface-2017-03-30-swagger. Use when a task mentions NetworkManagementClient or operations such as NetworkInterfacesListVirtualMachineScaleSetNetworkInterfaces, NetworkInterfacesListVirtualMachineScaleSetVMNetworkInterfaces, NetworkInterfacesGetVirtualMachineScaleSetNetworkInterface.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-vmssnetworkinterface-2017-03-30-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-vmssnetworkinterface-2017-03-30-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `NetworkInterfacesListVirtualMachineScaleSetNetworkInterfaces` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/networkInterfaces`: Gets all network interfaces in a virtual machine scale set.
- `NetworkInterfacesListVirtualMachineScaleSetVMNetworkInterfaces` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines/{virtualmachineIndex}/networkInterfaces`: Gets information about all network interfaces in a virtual machine in a virtual machine scale set.
- `NetworkInterfacesGetVirtualMachineScaleSetNetworkInterface` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}`: Get the specified network interface in a virtual machine scale set.
- `NetworkInterfacesListVirtualMachineScaleSetIpConfigurations` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}/ipConfigurations`: Get the specified network interface ip configuration in a virtual machine scale set.
- `NetworkInterfacesGetVirtualMachineScaleSetIpConfiguration` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}/ipConfigurations/{ipConfigurationName}`: Get the specified network interface ip configuration in a virtual machine scale set.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-vmssnetworkinterface-2017-03-30-swagger/`.
