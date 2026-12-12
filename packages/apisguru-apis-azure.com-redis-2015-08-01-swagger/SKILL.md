---
name: apisguru-apis-azure-com-redis-2015-08-01-swagger
description: Call the RedisManagementClient API (version 2015-08-01, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-redis-2015-08-01-swagger. Use when a task mentions RedisManagementClient or operations such as RedisList, RedisListByResourceGroup, RedisGet.
---

# RedisManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the RedisManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-redis-2015-08-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-redis-2015-08-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (8)

- `RedisList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Cache/Redis/`: Gets all Redis caches in the specified subscription.
- `RedisListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/`: Gets all Redis caches in a resource group.
- `RedisGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}`: Gets a Redis cache (resource description).
- `RedisCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}`: Create a Redis cache, or replace (overwrite/recreate, with potential downtime) an existing cache.
- `RedisDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}`: Deletes a Redis cache.
- `RedisForceReboot` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/forceReboot`: Reboot specified Redis node(s).
- `RedisListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/listKeys`: Retrieve a Redis cache's access keys.
- `RedisRegenerateKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/regenerateKey`: Regenerate the access keys for a Redis cache.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-redis-2015-08-01-swagger/`.
