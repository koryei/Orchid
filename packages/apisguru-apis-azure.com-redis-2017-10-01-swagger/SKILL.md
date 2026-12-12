---
name: apisguru-apis-azure-com-redis-2017-10-01-swagger
description: Call the RedisManagementClient API (version 2017-10-01, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-redis-2017-10-01-swagger. Use when a task mentions RedisManagementClient or operations such as OperationsList, RedisCheckNameAvailability, RedisList.
---

# RedisManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the RedisManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-redis-2017-10-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-redis-2017-10-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 26 shown)

- `OperationsList` — `GET /providers/Microsoft.Cache/operations`: Lists all of the available REST API operations of the Microsoft.Cache provider.
- `RedisCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Cache/CheckNameAvailability`: Checks that the redis cache name is valid and is not already in use.
- `RedisList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Cache/Redis`: Gets all Redis caches in the specified subscription.
- `RedisListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis`: Lists all Redis caches in a resource group.
- `FirewallRulesListByRedisResource` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{cacheName}/firewallRules`: Gets all firewall rules in the specified redis cache.
- `FirewallRulesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{cacheName}/firewallRules/{ruleName}`: Gets a single firewall rule in a specified redis cache.
- `FirewallRulesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{cacheName}/firewallRules/{ruleName}`: Create or update a redis cache firewall rule
- `FirewallRulesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{cacheName}/firewallRules/{ruleName}`: Deletes a single firewall rule in a specified redis cache.
- `PatchSchedulesListByRedisResource` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{cacheName}/patchSchedules`: Gets all patch schedules in the specified redis cache (there is only one).
- `RedisGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}`: Gets a Redis cache (resource description).
- `RedisCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}`: Create or replace (overwrite/recreate, with potential downtime) an existing Redis cache.
- `RedisDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}`: Deletes a Redis cache.
- `RedisUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}`: Update an existing Redis cache.
- `RedisExportData` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/export`: Export data from the redis cache to blobs in a container.
- `RedisForceReboot` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/forceReboot`: Reboot specified Redis node(s).
- `RedisImportData` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/import`: Import data into Redis cache.
- `LinkedServerList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/linkedServers`: Gets the list of linked servers associated with this redis cache (requires Premium SKU).
- `LinkedServerGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/linkedServers/{linkedServerName}`: Gets the detailed information about a linked server of a redis cache (requires Premium SKU).
- `LinkedServerCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/linkedServers/{linkedServerName}`: Adds a linked server to the Redis cache (requires Premium SKU).
- `LinkedServerDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/linkedServers/{linkedServerName}`: Deletes the linked server from a redis cache (requires Premium SKU).
- `RedisListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/listKeys`: Retrieve a Redis cache's access keys.
- `RedisListUpgradeNotifications` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/listUpgradeNotifications`: Gets any upgrade notifications for a Redis cache.
- `PatchSchedulesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/patchSchedules/{default}`: Gets the patching schedule of a redis cache (requires Premium SKU).
- `PatchSchedulesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/patchSchedules/{default}`: Create or replace the patching schedule for Redis cache (requires Premium SKU).
- `PatchSchedulesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/patchSchedules/{default}`: Deletes the patching schedule of a redis cache (requires Premium SKU).

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-redis-2017-10-01-swagger/`.
