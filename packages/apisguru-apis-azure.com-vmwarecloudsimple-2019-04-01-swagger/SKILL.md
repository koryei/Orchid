---
name: apisguru-apis-azure-com-vmwarecloudsimple-2019-04-01-swagger
description: Call the VMwareCloudSimple API (version 2019-04-01, 34 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-vmwarecloudsimple-2019-04-01-swagger. Use when a task mentions VMwareCloudSimple or operations such as OperationsList, DedicatedCloudNodesListBySubscription, DedicatedCloudServicesListBySubscription.
---

# VMwareCloudSimple

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the VMwareCloudSimple API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-vmwarecloudsimple-2019-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-vmwarecloudsimple-2019-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 34 shown)

- `OperationsList` — `GET /providers/Microsoft.VMwareCloudSimple/operations`: Implements list of available operations
- `DedicatedCloudNodesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudNodes`: Implements list of dedicated cloud nodes within subscription method
- `DedicatedCloudServicesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudServices`: Implements list of dedicatedCloudService objects within subscription method
- `SkusAvailabilityList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/availabilities`: Implements SkuAvailability List method
- `OperationsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/operationResults/{operationId}`: Implements get of async operation
- `PrivateCloudsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/privateClouds`: Implements private cloud list GET method
- `PrivateCloudsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/privateClouds/{pcName}`: Implements private cloud GET method
- `customizationPoliciesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/privateClouds/{pcName}/customizationPolicies`: Implements get of customization policies list
- `customizationPoliciesGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/privateClouds/{pcName}/customizationPolicies/{customizationPolicyName}`: Implements get of customization policy
- `ResourcePoolsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/privateClouds/{pcName}/resourcePools`: Implements get of resource pools list
- `ResourcePoolsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/privateClouds/{pcName}/resourcePools/{resourcePoolName}`: Implements get of resource pool
- `VirtualMachineTemplatesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/privateClouds/{pcName}/virtualMachineTemplates`: Implements list of available VM templates
- `VirtualMachineTemplatesGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/privateClouds/{pcName}/virtualMachineTemplates/{virtualMachineTemplateName}`: Implements virtual machine template GET method
- `VirtualNetworksList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/privateClouds/{pcName}/virtualNetworks`: Implements list available virtual networks within a subscription method
- `VirtualNetworksGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/privateClouds/{pcName}/virtualNetworks/{virtualNetworkName}`: Implements virtual network GET method
- `UsagesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/usages`: Implements Usages List method
- `VirtualMachinesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/virtualMachines`: Implements list virtual machine within subscription method
- `DedicatedCloudNodesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudNodes`: Implements list of dedicated cloud nodes within RG method
- `DedicatedCloudNodesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudNodes/{dedicatedCloudNodeName}`: Implements dedicated cloud node GET method
- `DedicatedCloudNodesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudNodes/{dedicatedCloudNodeName}`: Implements dedicated cloud node PUT method
- `DedicatedCloudNodesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudNodes/{dedicatedCloudNodeName}`: Implements dedicated cloud node DELETE method
- `DedicatedCloudNodesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudNodes/{dedicatedCloudNodeName}`: Implements dedicated cloud node PATCH method
- `DedicatedCloudServicesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudServices`: Implements list of dedicatedCloudService objects within RG method
- `DedicatedCloudServicesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudServices/{dedicatedCloudServiceName}`: Implements dedicatedCloudService GET method
- `DedicatedCloudServicesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudServices/{dedicatedCloudServiceName}`: Implements dedicated cloud service PUT method

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-vmwarecloudsimple-2019-04-01-swagger/`.
