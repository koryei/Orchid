---
name: apisguru-apis-azure-com-vmwarecloudsimple-2019-04-01-swagger
description: Call the VMwareCloudSimple API (version 2019-04-01, 34 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-vmwarecloudsimple-2019-04-01-swagger. Use when a task mentions VMwareCloudSimple or operations such as OperationsList, DedicatedCloudNodesListBySubscription, DedicatedCloudServicesListBySubscription.
---

# VMwareCloudSimple

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure VMwareCloudSimple Resource Provider and want a typed,
dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.
That means managing private clouds and their inventory (resource pools, VM templates, virtual
networks, customization policies), dedicated cloud nodes and services, virtual machines, or
checking SKU availability and region usages.

## Trigger phrases

Use this package when a request sounds like one of these:

- "List my CloudSimple virtual machines in a resource group" → `virtualMachinesListByResourceGroup`.
- "Start (power on) virtual machine vm-1" → `virtualMachinesStart`.
- "Stop, shut down, suspend or reboot a VM" → `virtualMachinesStop` (with `mode`).
- "Create or update a virtual machine" → `virtualMachinesCreateOrUpdate`.
- "Tag a virtual machine" → `virtualMachinesUpdate` (PATCH with `body.tags`).
- "Which VM templates are available in this private cloud resource pool?" → `virtualMachineTemplatesList`.
- "List virtual networks for a resource pool" → `virtualNetworksList`.
- "Show private clouds in region westus2" → `privateCloudsList`.
- "List dedicated cloud nodes / services in my subscription" → `dedicatedCloudNodesListBySubscription`, `dedicatedCloudServicesListBySubscription`.
- "How many nodes are used, or what limits do I have in this region?" → `usagesList`.
- "Which SKUs can I buy in this region?" → `skusAvailabilityList`.
- "Did my long-running operation finish?" → `operationsGet`.
- "What operations does this provider expose?" → `operationsList`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-vmwarecloudsimple-2019-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id), and `OrchidClient` (or `createClient`) exposes one method per operation.
2. MCP: the tools live in `packages/apisguru-apis-azure.com-vmwarecloudsimple-2019-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `createMcpServer` wraps them in a server.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`). Pass the bearer token as `accessToken`; it is sent as `Authorization: Bearer <token>`.
5. The `api-version` query parameter defaults to `2019-04-01`; override it per client or per call.

## Operations (34)

Naming: the OpenAPI operation id is `Group_Action`. The SDK method is camelCase
(`virtualMachinesStart`) and the MCP tool is snake_case (`virtual_machines_start`).
Every path below is prefixed by the base URL.

### Provider and async operations

- `operationsList` / `operations_list` (`Operations_List`) — `GET /providers/Microsoft.VMwareCloudSimple/operations`: list the operations this provider exposes.
- `operationsGet` / `operations_get` (`Operations_Get`) — `GET /subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/operationResults/{operationId}`: read the result of an async operation.
- `skusAvailabilityList` / `skus_availability_list` (`SkusAvailability_List`) — `GET .../locations/{regionId}/availabilities`: list the SKUs available in a region.
- `usagesList` / `usages_list` (`Usages_List`) — `GET .../locations/{regionId}/usages`: list quota usages in a region.

### Private clouds and their inventory

- `privateCloudsList` / `private_clouds_list` (`PrivateClouds_List`) — `GET .../locations/{regionId}/privateClouds`.
- `privateCloudsGet` / `private_clouds_get` (`PrivateClouds_Get`) — `GET .../privateClouds/{pcName}`.
- `customizationPoliciesList` / `customization_policies_list` (`customizationPolicies_List`) — `GET .../privateClouds/{pcName}/customizationPolicies`.
- `customizationPoliciesGet` / `customization_policies_get` (`customizationPolicies_Get`) — `GET .../customizationPolicies/{customizationPolicyName}`.
- `resourcePoolsList` / `resource_pools_list` (`ResourcePools_List`) — `GET .../privateClouds/{pcName}/resourcePools`.
- `resourcePoolsGet` / `resource_pools_get` (`ResourcePools_Get`) — `GET .../resourcePools/{resourcePoolName}`.
- `virtualMachineTemplatesList` / `virtual_machine_templates_list` (`VirtualMachineTemplates_List`) — `GET .../privateClouds/{pcName}/virtualMachineTemplates` (needs `resourcePoolName`).
- `virtualMachineTemplatesGet` / `virtual_machine_templates_get` (`VirtualMachineTemplates_Get`) — `GET .../virtualMachineTemplates/{virtualMachineTemplateName}`.
- `virtualNetworksList` / `virtual_networks_list` (`VirtualNetworks_List`) — `GET .../privateClouds/{pcName}/virtualNetworks` (needs `resourcePoolName`).
- `virtualNetworksGet` / `virtual_networks_get` (`VirtualNetworks_Get`) — `GET .../virtualNetworks/{virtualNetworkName}`.

### Subscription-wide lists

- `dedicatedCloudNodesListBySubscription` / `dedicated_cloud_nodes_list_by_subscription` (`DedicatedCloudNodes_ListBySubscription`) — `GET /subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudNodes`.
- `dedicatedCloudServicesListBySubscription` / `dedicated_cloud_services_list_by_subscription` (`DedicatedCloudServices_ListBySubscription`) — `GET .../dedicatedCloudServices`.
- `virtualMachinesListBySubscription` / `virtual_machines_list_by_subscription` (`VirtualMachines_ListBySubscription`) — `GET .../virtualMachines`.

### Dedicated cloud nodes (resource group scoped)

Base path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudNodes`

- `dedicatedCloudNodesListByResourceGroup` / `dedicated_cloud_nodes_list_by_resource_group` (`DedicatedCloudNodes_ListByResourceGroup`) — `GET` the base path.
- `dedicatedCloudNodesGet` / `dedicated_cloud_nodes_get` (`DedicatedCloudNodes_Get`) — `GET .../{dedicatedCloudNodeName}`.
- `dedicatedCloudNodesCreateOrUpdate` / `dedicated_cloud_nodes_create_or_update` (`DedicatedCloudNodes_CreateOrUpdate`) — `PUT .../{dedicatedCloudNodeName}` with a node body.
- `dedicatedCloudNodesUpdate` / `dedicated_cloud_nodes_update` (`DedicatedCloudNodes_Update`) — `PATCH .../{dedicatedCloudNodeName}` with `body.tags`.
- `dedicatedCloudNodesDelete` / `dedicated_cloud_nodes_delete` (`DedicatedCloudNodes_Delete`) — `DELETE .../{dedicatedCloudNodeName}`.

### Dedicated cloud services (resource group scoped)

Base path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudServices`

- `dedicatedCloudServicesListByResourceGroup` / `dedicated_cloud_services_list_by_resource_group` (`DedicatedCloudServices_ListByResourceGroup`) — `GET` the base path.
- `dedicatedCloudServicesGet` / `dedicated_cloud_services_get` (`DedicatedCloudServices_Get`) — `GET .../{dedicatedCloudServiceName}`.
- `dedicatedCloudServicesCreateOrUpdate` / `dedicated_cloud_services_create_or_update` (`DedicatedCloudServices_CreateOrUpdate`) — `PUT .../{dedicatedCloudServiceName}` with a service body.
- `dedicatedCloudServicesUpdate` / `dedicated_cloud_services_update` (`DedicatedCloudServices_Update`) — `PATCH .../{dedicatedCloudServiceName}` with `body.tags`.
- `dedicatedCloudServicesDelete` / `dedicated_cloud_services_delete` (`DedicatedCloudServices_Delete`) — `DELETE .../{dedicatedCloudServiceName}`.

### Virtual machines (resource group scoped)

Base path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/virtualMachines`

- `virtualMachinesListByResourceGroup` / `virtual_machines_list_by_resource_group` (`VirtualMachines_ListByResourceGroup`) — `GET` the base path.
- `virtualMachinesGet` / `virtual_machines_get` (`VirtualMachines_Get`) — `GET .../{virtualMachineName}`.
- `virtualMachinesCreateOrUpdate` / `virtual_machines_create_or_update` (`VirtualMachines_CreateOrUpdate`) — `PUT .../{virtualMachineName}` with a VM body.
- `virtualMachinesUpdate` / `virtual_machines_update` (`VirtualMachines_Update`) — `PATCH .../{virtualMachineName}` with `body.tags`.
- `virtualMachinesDelete` / `virtual_machines_delete` (`VirtualMachines_Delete`) — `DELETE .../{virtualMachineName}`.
- `virtualMachinesStart` / `virtual_machines_start` (`VirtualMachines_Start`) — `POST .../{virtualMachineName}/start`: power on.
- `virtualMachinesStop` / `virtual_machines_stop` (`VirtualMachines_Stop`) — `POST .../{virtualMachineName}/stop`: accepts `mode` = `reboot`, `suspend`, `shutdown` or `poweroff`.

## Errors and retries

- Non-2xx responses throw `ApiError` with `status` and `body`; in MCP the tool result has `isError: true` and the text starts with the status code.
- 429, 502, 503, 504 and network failures are retried (`maxRetries`, default 2), honouring `Retry-After`.
- Invalid tool input comes back as `Invalid input: <field>: <message>`.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-vmwarecloudsimple-2019-04-01-swagger/`.
