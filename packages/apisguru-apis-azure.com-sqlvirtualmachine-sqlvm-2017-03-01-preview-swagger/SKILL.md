---
name: apisguru-apis-azure-com-sqlvirtualmachine-sqlvm-2017-03-01-df213
description: Call the SqlVirtualMachineManagementClient API (version 2017-03-01-preview, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-sqlvirtualmachine-sqlvm-2017-03-01-preview-swagger. Use when a task mentions SqlVirtualMachineManagementClient or operations such as OperationsList, SqlVirtualMachineGroupsList, SqlVirtualMachinesList.
---

# SqlVirtualMachineManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SqlVirtualMachineManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-sqlvirtualmachine-sqlvm-2017-03-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-sqlvirtualmachine-sqlvm-2017-03-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (18)

- `OperationsList` — `GET /providers/Microsoft.SqlVirtualMachine/operations`: Lists all of the available SQL Rest API operations.
- `SqlVirtualMachineGroupsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups`: Gets all SQL virtual machine groups in a subscription.
- `SqlVirtualMachinesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachines`: Gets all SQL virtual machines in a subscription.
- `SqlVirtualMachineGroupsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups`: Gets all SQL virtual machine groups in a resource group.
- `SqlVirtualMachineGroupsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups/{sqlVirtualMachineGroupName}`: Gets a SQL virtual machine group.
- `SqlVirtualMachineGroupsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups/{sqlVirtualMachineGroupName}`: Creates or updates a SQL virtual machine group.
- `SqlVirtualMachineGroupsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups/{sqlVirtualMachineGroupName}`: Deletes a SQL virtual machine group.
- `SqlVirtualMachineGroupsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups/{sqlVirtualMachineGroupName}`: Updates SQL virtual machine group tags.
- `AvailabilityGroupListenersListByGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups/{sqlVirtualMachineGroupName}/availabilityGroupListeners`: Lists all availability group listeners in a SQL virtual machine group.
- `AvailabilityGroupListenersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups/{sqlVirtualMachineGroupName}/availabilityGroupListeners/{availabilityGroupListenerName}`: Gets an availability group listener.
- `AvailabilityGroupListenersCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups/{sqlVirtualMachineGroupName}/availabilityGroupListeners/{availabilityGroupListenerName}`: Creates or updates an availability group listener.
- `AvailabilityGroupListenersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups/{sqlVirtualMachineGroupName}/availabilityGroupListeners/{availabilityGroupListenerName}`: Deletes an availability group listener.
- `SqlVirtualMachinesListBySqlVmGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups/{sqlVirtualMachineGroupName}/sqlVirtualMachines`: Gets the list of sql virtual machines in a SQL virtual machine group.
- `SqlVirtualMachinesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachines`: Gets all SQL virtual machines in a resource group.
- `SqlVirtualMachinesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachines/{sqlVirtualMachineName}`: Gets a SQL virtual machine.
- `SqlVirtualMachinesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachines/{sqlVirtualMachineName}`: Creates or updates a SQL virtual machine.
- `SqlVirtualMachinesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachines/{sqlVirtualMachineName}`: Deletes a SQL virtual machine.
- `SqlVirtualMachinesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachines/{sqlVirtualMachineName}`: Updates a SQL virtual machine.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-sqlvirtualmachine-sqlvm-2017-03-01-preview-swagger/`.
