---
name: apisguru-apis-azure-com-storsimple1200series-storsimple-20-360ee
description: Call the StorSimpleManagementClient API (version 2016-10-01, 94 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-storsimple1200series-storsimple-2016-10-01-swagger. Use when a task mentions StorSimpleManagementClient or operations such as AvailableProviderOperationsList, ManagersList, ManagersListByResourceGroup.
---

# StorSimpleManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the StorSimpleManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-storsimple1200series-storsimple-2016-10-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-storsimple1200series-storsimple-2016-10-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 94 shown)

- `AvailableProviderOperationsList` — `GET /providers/Microsoft.StorSimple/operations`: List of AvailableProviderOperations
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
- `BackupsListByManager` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/backups`: Retrieves all the backups in a manager.
- `ManagersUploadRegistrationCertificate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/certificates/{certificateName}`: Upload Vault Cred Certificate.
- `AlertsClear` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/clearAlerts`: Clear the alerts.
- `DevicesListByManager` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/devices`: Retrieves all the devices in a manager.
- `DevicesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/devices/{deviceName}`: Returns the properties of the specified device name.
- `DevicesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/devices/{deviceName}`: Deletes the device.
- `DevicesPatch` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/devices/{deviceName}`: Patches the device.
- `DevicesGetAlertSettings` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/devices/{deviceName}/alertSettings/default`: Returns the alert settings of the specified device name.
- `DevicesCreateOrUpdateAlertSettings` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/devices/{deviceName}/alertSettings/default`: Creates or updates the alert settings
- `BackupScheduleGroupsListByDevice` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/devices/{deviceName}/backupScheduleGroups`: Retrieves all the backup schedule groups in a device.
- `BackupScheduleGroupsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/devices/{deviceName}/backupScheduleGroups/{scheduleGroupName}`: Returns the properties of the specified backup schedule group name.
- `BackupScheduleGroupsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/devices/{deviceName}/backupScheduleGroups/{scheduleGroupName}`: Creates or Updates the backup schedule Group.
- `BackupScheduleGroupsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers/{managerName}/devices/{deviceName}/backupScheduleGroups/{scheduleGroupName}`: Deletes the backup schedule group.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-storsimple1200series-storsimple-2016-10-01-swagger/`.
