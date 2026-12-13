---
name: apisguru-apis-azure-com-postgresql-2017-12-01-swagger
description: Call the PostgreSQLManagementClient API (version 2017-12-01, 29 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-postgresql-2017-12-01-swagger. Use when a task mentions PostgreSQLManagementClient or operations such as OperationsList, CheckNameAvailabilityExecute, LocationBasedPerformanceTierList.
---

# PostgreSQLManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PostgreSQLManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Typical requests that should bring you here:

- "List the Azure PostgreSQL servers in my subscription." (`listServers`)
- "Show the servers in resource group `my-rg`." (`listByResourceGroup`)
- "Get the details of server `my-server`." (`getServer`)
- "Create a PostgreSQL server from a restore point." (`createServer` with `createMode: "PointInTimeRestore"`)
- "Change the SKU or add a tag on an existing server." (`updateServer`)
- "Delete or restart server `my-server`." (`deleteServer`, `restartServer`)
- "List the replicas of a server." (`listReplicas`)
- "Show or change a server parameter such as `max_connections`." (`listConfigurations`, `getConfiguration`, `updateConfiguration`)
- "Create, list or drop a database on the server." (`listDatabases`, `getDatabase`, `createOrUpdateDatabase`, `deleteDatabase`)
- "Open the firewall for an IP range." (`listFirewallRules`, `getFirewallRule`, `createOrUpdateFirewallRule`, `deleteFirewallRule`)
- "Allow a subnet through the virtual network rules." (`listVirtualNetworkRules`, `getVirtualNetworkRule`, `createOrUpdateVirtualNetworkRule`, `deleteVirtualNetworkRule`)
- "Turn the threat detection policy on or off." (`getSecurityAlertPolicy`, `createOrUpdateSecurityAlertPolicy`)
- "List the log files of a server." (`listLogFiles`)
- "Check whether a resource name is free." (`checkNameAvailability`)
- "List the performance tiers in a region." (`listPerformanceTiers`)
- "List the operations the provider supports." (`listOperations`)

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-postgresql-2017-12-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-postgresql-2017-12-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azure_auth`). Pass an Azure access token as `accessToken`, either as a string or as a function that returns a fresh one.
5. Subscription: pass `subscriptionId` to the client, or per call to the MCP tools.

## Operations (29)

All paths are under the provider `/providers/Microsoft.DBforPostgreSQL` and take an `api-version` query parameter, which defaults to `2017-12-01`.

- `OperationsList` - `GET /providers/Microsoft.DBforPostgreSQL/operations`: Lists all of the available REST API operations.
- `CheckNameAvailabilityExecute` - `POST /subscriptions/{subscriptionId}/providers/Microsoft.DBforPostgreSQL/checkNameAvailability`: Check the availability of name for resource.
- `LocationBasedPerformanceTierList` - `GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforPostgreSQL/locations/{locationName}/performanceTiers`: List all the performance tiers at specified location in a given subscription.
- `ServersList` - `GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforPostgreSQL/servers`: List all the servers in a given subscription.
- `ServersListByResourceGroup` - `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers`: List all the servers in a given resource group.
- `ServersGet` - `GET .../servers/{serverName}`: Gets information about a server.
- `ServersCreate` - `PUT .../servers/{serverName}`: Creates a new server, or will overwrite an existing server.
- `ServersUpdate` - `PATCH .../servers/{serverName}`: Updates an existing server.
- `ServersDelete` - `DELETE .../servers/{serverName}`: Deletes a server.
- `ServersRestart` - `POST .../servers/{serverName}/restart`: Restarts a server.
- `ReplicasListByServer` - `GET .../servers/{serverName}/Replicas`: List all the replicas for a given server.
- `ConfigurationsListByServer` - `GET .../servers/{serverName}/configurations`: List all the configurations in a given server.
- `ConfigurationsGet` - `GET .../configurations/{configurationName}`: Gets information about a configuration of server.
- `ConfigurationsCreateOrUpdate` - `PUT .../configurations/{configurationName}`: Updates a configuration of a server.
- `DatabasesListByServer` - `GET .../servers/{serverName}/databases`: List all the databases in a given server.
- `DatabasesGet` - `GET .../databases/{databaseName}`: Gets information about a database.
- `DatabasesCreateOrUpdate` - `PUT .../databases/{databaseName}`: Creates a new database or updates an existing database.
- `DatabasesDelete` - `DELETE .../databases/{databaseName}`: Deletes a database.
- `FirewallRulesListByServer` - `GET .../servers/{serverName}/firewallRules`: List all the firewall rules in a given server.
- `FirewallRulesGet` - `GET .../firewallRules/{firewallRuleName}`: Gets information about a server firewall rule.
- `FirewallRulesCreateOrUpdate` - `PUT .../firewallRules/{firewallRuleName}`: Creates a new firewall rule or updates an existing firewall rule.
- `FirewallRulesDelete` - `DELETE .../firewallRules/{firewallRuleName}`: Deletes a server firewall rule.
- `LogFilesListByServer` - `GET .../servers/{serverName}/logFiles`: List all the log files in a given server.
- `ServerSecurityAlertPoliciesGet` - `GET .../securityAlertPolicies/{securityAlertPolicyName}`: Get a server's security alert policy.
- `ServerSecurityAlertPoliciesCreateOrUpdate` - `PUT .../securityAlertPolicies/{securityAlertPolicyName}`: Creates or updates a threat detection policy.
- `VirtualNetworkRulesListByServer` - `GET .../servers/{serverName}/virtualNetworkRules`: Gets a list of virtual network rules in a server.
- `VirtualNetworkRulesGet` - `GET .../virtualNetworkRules/{virtualNetworkRuleName}`: Gets a virtual network rule.
- `VirtualNetworkRulesCreateOrUpdate` - `PUT .../virtualNetworkRules/{virtualNetworkRuleName}`: Creates or updates an existing virtual network rule.
- `VirtualNetworkRulesDelete` - `DELETE .../virtualNetworkRules/{virtualNetworkRuleName}`: Deletes the virtual network rule with the given name.

`...` stands for `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}`. The `securityAlertPolicyName` is always `Default`.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-postgresql-2017-12-01-swagger/`.
