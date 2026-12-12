---
name: apisguru-apis-azure-com-postgresql-2017-12-01-preview-swagger
description: Call the PostgreSQLManagementClient API (version 2017-12-01-preview, 33 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-postgresql-2017-12-01-preview-swagger. Use when a task mentions PostgreSQLManagementClient or operations such as OperationsList, CheckNameAvailabilityExecute, LocationBasedPerformanceTierList.
---

# PostgreSQLManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PostgreSQLManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-postgresql-2017-12-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-postgresql-2017-12-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 33 shown)

- `OperationsList` — `GET /providers/Microsoft.DBforPostgreSQL/operations`: Lists all of the available REST API operations.
- `CheckNameAvailabilityExecute` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.DBforPostgreSQL/checkNameAvailability`: Check the availability of name for resource
- `LocationBasedPerformanceTierList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforPostgreSQL/locations/{locationName}/performanceTiers`: List all the performance tiers at specified location in a given subscription.
- `ServersList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforPostgreSQL/servers`: List all the servers in a given subscription.
- `ServersListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers`: List all the servers in a given resource group.
- `ServersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}`: Gets information about a server.
- `ServersCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}`: Creates a new server, or will overwrite an existing server.
- `ServersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}`: Deletes a server.
- `ServersUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}`: Updates an existing server.
- `ServerAdministratorsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/Administrators/activeDirectory`: Gets information about a AAD server administrator.
- `ServerAdministratorsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/Administrators/activeDirectory`: Creates or update active directory administrator on an existing server.
- `ServerAdministratorsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/Administrators/activeDirectory`: Deletes AAD Administrator.
- `ReplicasListByServer` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/Replicas`: List all the replicas for a given server.
- `ServerAdministratorsListByServer` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/administrators`: Returns a list of server Administrators.
- `ConfigurationsListByServer` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/configurations`: List all the configurations in a given server.
- `ConfigurationsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/configurations/{configurationName}`: Gets information about a configuration of server.
- `ConfigurationsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/configurations/{configurationName}`: Updates a configuration of a server.
- `DatabasesListByServer` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/databases`: List all the databases in a given server.
- `DatabasesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/databases/{databaseName}`: Gets information about a database.
- `DatabasesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/databases/{databaseName}`: Creates a new database or updates an existing database.
- `DatabasesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/databases/{databaseName}`: Deletes a database.
- `FirewallRulesListByServer` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/firewallRules`: List all the firewall rules in a given server.
- `FirewallRulesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/firewallRules/{firewallRuleName}`: Gets information about a server firewall rule.
- `FirewallRulesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/firewallRules/{firewallRuleName}`: Creates a new firewall rule or updates an existing firewall rule.
- `FirewallRulesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/firewallRules/{firewallRuleName}`: Deletes a server firewall rule.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-postgresql-2017-12-01-preview-swagger/`.
