---
name: apisguru-apis-azure-com-storsimple8000series-storsimple-20-78545
description: Call the StorSimple8000SeriesManagementClient API (version 2017-06-01, 92 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-storsimple8000series-storsimple-2017-06-01-swagger. Use when a task mentions StorSimple8000SeriesManagementClient or operations such as OperationsList, ManagersList, ManagersListByResourceGroup.
---

# StorSimple8000SeriesManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the StorSimple8000SeriesManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-storsimple8000series-storsimple-2017-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-storsimple8000series-storsimple-2017-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 92 shown)

- `OperationsList` — `GET /providers/Microsoft.StorSimple/operations`: Lists all of the available REST API operations of the Microsoft.StorSimple provider
- `ManagersList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.StorSimple/managers`: Retrieves all the managers in a subscription.
- `ManagersListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers`: Retrieves all the managers in a resource group.
- `ManagersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}`: Returns the properties of the specified manager name.
- `ManagersCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}`: Creates or updates the manager.
- `ManagersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}`: Deletes the manager.
- `ManagersUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}`: Updates the StorSimple Manager.
- `AccessControlRecordsListByManager` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/accessControlRecords`: Retrieves all the access control records in a manager.
- `AccessControlRecordsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/accessControlRecords/{accessControlRecordName}`: Returns the properties of the specified access control record name.
- `AccessControlRecordsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/accessControlRecords/{accessControlRecordName}`: Creates or Updates an access control record.
- `AccessControlRecordsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/accessControlRecords/{accessControlRecordName}`: Deletes the access control record.
- `AlertsListByManager` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/alerts`: Retrieves all the alerts in a manager.
- `BandwidthSettingsListByManager` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/bandwidthSettings`: Retrieves all the bandwidth setting in a manager.
- `BandwidthSettingsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/bandwidthSettings/{bandwidthSettingName}`: Returns the properties of the specified bandwidth setting name.
- `BandwidthSettingsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/bandwidthSettings/{bandwidthSettingName}`: Creates or updates the bandwidth setting
- `BandwidthSettingsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/bandwidthSettings/{bandwidthSettingName}`: Deletes the bandwidth setting
- `AlertsClear` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/clearAlerts`: Clear the alerts.
- `CloudAppliancesListSupportedConfigurations` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/cloudApplianceConfigurations`: Lists supported cloud appliance models and supported configurations.
- `DevicesConfigure` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/configureDevice`: Complete minimal setup before using the device.
- `DevicesListByManager` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/devices`: Returns the list of devices for the specified manager.
- `DevicesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/devices/{deviceName}`: Returns the properties of the specified device.
- `DevicesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/devices/{deviceName}`: Deletes the device.
- `DevicesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/devices/{deviceName}`: Patches the device.
- `DeviceSettingsGetAlertSettings` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/devices/{deviceName}/alertSettings/default`: Gets the alert settings of the specified device.
- `DeviceSettingsCreateOrUpdateAlertSettings` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/devices/{deviceName}/alertSettings/default`: Creates or updates the alert settings of the specified device.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-storsimple8000series-storsimple-2017-06-01-swagger/`.
