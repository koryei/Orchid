---
name: apisguru-apis-azure-com-mysql-queryperformanceinsights-201-85346
description: Call the MySQLManagementClient API (version 2018-06-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-mysql-queryperformanceinsights-2018-06-01-swagger. Use when a task mentions MySQLManagementClient or operations such as QueryTextsListByServer, QueryTextsGet, TopQueryStatisticsListByServer.
---

# MySQLManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MySQLManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-mysql-queryperformanceinsights-2018-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-mysql-queryperformanceinsights-2018-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `QueryTextsListByServer` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/queryTexts`: Retrieve the Query-Store query texts for specified queryIds.
- `QueryTextsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/queryTexts/{queryId}`: Retrieve the Query-Store query texts for the queryId.
- `TopQueryStatisticsListByServer` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/topQueryStatistics`: Retrieve the Query-Store top queries for specified metric and aggregation.
- `TopQueryStatisticsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/topQueryStatistics/{queryStatisticId}`: Retrieve the query statistic for specified identifier.
- `WaitStatisticsListByServer` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/waitStatistics`: Retrieve wait statistics for specified aggregation window.
- `WaitStatisticsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/waitStatistics/{waitStatisticsId}`: Retrieve wait statistics for specified identifier.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-mysql-queryperformanceinsights-2018-06-01-swagger/`.
