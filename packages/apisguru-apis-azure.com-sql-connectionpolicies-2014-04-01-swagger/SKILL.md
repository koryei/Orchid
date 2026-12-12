---
name: apisguru-apis-azure-com-sql-connectionpolicies-2014-04-01-4bba1
description: Call the Azure SQL Server API spec API (version 2014-04-01, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-sql-connectionpolicies-2014-04-01-swagger. Use when a task mentions Azure SQL Server API spec or operations such as ServerConnectionPoliciesGet, ServerConnectionPoliciesCreateOrUpdate.
---

# Azure SQL Server API spec

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure SQL Server API spec API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-sql-connectionpolicies-2014-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-sql-connectionpolicies-2014-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (2)

- `ServerConnectionPoliciesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/connectionPolicies/{connectionPolicyName}`: Gets the server's secure connection policy.
- `ServerConnectionPoliciesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/connectionPolicies/{connectionPolicyName}`: Creates or updates the server's connection policy.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-sql-connectionpolicies-2014-04-01-swagger/`.
