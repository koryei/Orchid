---
name: apisguru-apis-azure-com-workloadmonitor-microsoft-workload-a6211
description: Call the Workload Monitor API (version 2018-08-31-preview, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-workloadmonitor-microsoft.workloadmonitor-2018-08-31-preview-swagg. Use when a task mentions Workload Monitor or operations such as OperationsList, ComponentsSummaryList, MonitorInstancesSummaryList.
---

# Workload Monitor

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Workload Monitor API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-workloadmonitor-microsoft.workloadmonitor-2018-08-31-preview-swagg/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-workloadmonitor-microsoft.workloadmonitor-2018-08-31-preview-swagg/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (13)

- `OperationsList` — `GET /providers/Microsoft.WorkloadMonitor/operations`: Gets the details of all operations possible on the resource provider.
- `ComponentsSummaryList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.WorkloadMonitor/componentsSummary`: Get subscription wide details of components.
- `MonitorInstancesSummaryList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.WorkloadMonitor/monitorInstancesSummary`: Get subscription wide health instances.
- `ComponentsListByResource` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/components`: Get list of components for a resource.
- `ComponentsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/components/{componentId}`: Get details of a component.
- `MonitorInstancesListByResource` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/monitorInstances`: Get list of monitor instances for a resource.
- `MonitorInstancesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/monitorInstances/{monitorInstanceId}`: Get details of a monitorInstance.
- `MonitorsListByResource` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/monitors`: Get list of a monitors of a resource.
- `MonitorsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/monitors/{monitorId}`: Get details of a single monitor.
- `MonitorsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/monitors/{monitorId}`: Update a Monitor's configuration.
- `NotificationSettingsListByResource` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/notificationSettings`: Get list of notification settings for a resource.
- `NotificationSettingsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/notificationSettings/{notificationSettingName}`: Get a of notification setting for a resource.
- `NotificationSettingsUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/notificationSettings/{notificationSettingName}`: Update notification settings for a resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-workloadmonitor-microsoft.workloadmonitor-2018-08-31-preview-swagg/`.
