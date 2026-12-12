---
name: apisguru-apis-azure-com-recoveryservicessiterecovery-servi-75bf0
description: Call the SiteRecoveryManagementClient API (version 2018-07-10, 126 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-recoveryservicessiterecovery-service-2018-07-10-swagger. Use when a task mentions SiteRecoveryManagementClient or operations such as ReplicationEligibilityResultsList, ReplicationEligibilityResultsGet, OperationsList.
---

# SiteRecoveryManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SiteRecoveryManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-recoveryservicessiterecovery-service-2018-07-10-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-recoveryservicessiterecovery-service-2018-07-10-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 126 shown)

- `ReplicationEligibilityResultsList` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{virtualMachineName}/providers/Microsoft.RecoveryServices/replicationEligibilityResults`: Gets the validation errors in case the VM is unsuitable for protection.
- `ReplicationEligibilityResultsGet` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{virtualMachineName}/providers/Microsoft.RecoveryServices/replicationEligibilityResults/default`: Gets the validation errors in case the VM is unsuitable for protection.
- `OperationsList` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/operations`: Returns the list of available operations.
- `ReplicationAlertSettingsList` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{resourceName}/replicationAlertSettings`: Gets the list of configured email notification(alert) configurations.
- `ReplicationAlertSettingsGet` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{resourceName}/replicationAlertSettings/{alertSettingName}`: Gets an email notification(alert) configuration.
- `ReplicationAlertSettingsCreate` — `PUT /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{resourceName}/replicationAlertSettings/{alertSettingName}`: Configures email notifications for this vault.
- `ReplicationEventsList` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{resourceName}/replicationEvents`: Gets the list of Azure Site Recovery events.
- `ReplicationEventsGet` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{resourceName}/replicationEvents/{eventName}`: Get the details of an Azure Site recovery event.
- `ReplicationFabricsList` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{resourceName}/replicationFabrics`: Gets the list of ASR fabrics
- `ReplicationFabricsGet` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{resourceName}/replicationFabrics/{fabricName}`: Gets the details of an ASR fabric.
- `ReplicationFabricsCreate` — `PUT /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{resourceName}/replicationFabrics/{fabricName}`: Creates an Azure Site Recovery fabric.
- `ReplicationFabricsPurge` — `DELETE /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{resourceName}/replicationFabrics/{fabricName}`: Purges the site.
- `ReplicationFabricsCheckConsistency` — `POST /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{resourceName}/replicationFabrics/{fabricName}/checkConsistency`: Checks the consistency of the ASR fabric.
- `ReplicationFabricsMigrateToAad` — `POST /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{resourceName}/replicationFabrics/{fabricName}/migratetoaad`: Migrates the site to AAD.
- `ReplicationFabricsReassociateGateway` — `POST /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{resourceName}/replicationFabrics/{fabricName}/reassociateGateway`: Perform failover of the process server.
- `ReplicationFabricsDelete` — `POST /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{resourceName}/replicationFabrics/{fabricName}/remove`: Deletes the site.
- `ReplicationFabricsRenewCertificate` — `POST /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{resourceName}/replicationFabrics/{fabricName}/renewCertificate`: Renews certificate for the fabric.
- `ReplicationLogicalNetworksListByReplicationFabrics` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{resourceName}/replicationFabrics/{fabricName}/replicationLogicalNetworks`: Gets the list of logical networks under a fabric.
- `ReplicationLogicalNetworksGet` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{resourceName}/replicationFabrics/{fabricName}/replicationLogicalNetworks/{logicalNetworkName}`: Gets a logical network with specified server id and logical network name.
- `ReplicationNetworksListByReplicationFabrics` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{resourceName}/replicationFabrics/{fabricName}/replicationNetworks`: Gets the list of networks under a fabric.
- `ReplicationNetworksGet` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{resourceName}/replicationFabrics/{fabricName}/replicationNetworks/{networkName}`: Gets a network with specified server id and network name.
- `ReplicationNetworkMappingsListByReplicationNetworks` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{resourceName}/replicationFabrics/{fabricName}/replicationNetworks/{networkName}/replicationNetworkMappings`: Gets all the network mappings under a network.
- `ReplicationNetworkMappingsGet` — `GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{resourceName}/replicationFabrics/{fabricName}/replicationNetworks/{networkName}/replicationNetworkMappings/{networkMappingName}`: Gets network mapping by name.
- `ReplicationNetworkMappingsCreate` — `PUT /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{resourceName}/replicationFabrics/{fabricName}/replicationNetworks/{networkName}/replicationNetworkMappings/{networkMappingName}`: Creates network mapping.
- `ReplicationNetworkMappingsDelete` — `DELETE /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{resourceName}/replicationFabrics/{fabricName}/replicationNetworks/{networkName}/replicationNetworkMappings/{networkMappingName}`: Delete network mapping.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-recoveryservicessiterecovery-service-2018-07-10-swagger/`.
