---
name: apisguru-apis-azure-com-network-vmsspublicipaddress-2018-1-f903b
description: Call the NetworkManagementClient API (version 2018-10-01, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-vmsspublicipaddress-2018-10-01-swagger. Use when a task mentions NetworkManagementClient or operations such as PublicIPAddressesListVirtualMachineScaleSetPublicIPAddresses, PublicIPAddressesListVirtualMachineScaleSetVMPublicIPAddresses, PublicIPAddressesGetVirtualMachineScaleSetPublicIPAddress.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-vmsspublicipaddress-2018-10-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-vmsspublicipaddress-2018-10-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (3)

- `PublicIPAddressesListVirtualMachineScaleSetPublicIPAddresses` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/publicipaddresses`: Gets information about all public IP addresses on a virtual machine scale set level.
- `PublicIPAddressesListVirtualMachineScaleSetVMPublicIPAddresses` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}/ipconfigurations/{ipConfigurationName}/publicipaddresses`: Gets information about all public IP addresses in a virtual machine IP configuration in a virtual…
- `PublicIPAddressesGetVirtualMachineScaleSetPublicIPAddress` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}/ipconfigurations/{ipConfigurationName}/publicipaddresses/{publicIpAddressName}`: Get the specified public IP address in a virtual machine scale set.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-vmsspublicipaddress-2018-10-01-swagger/`.
