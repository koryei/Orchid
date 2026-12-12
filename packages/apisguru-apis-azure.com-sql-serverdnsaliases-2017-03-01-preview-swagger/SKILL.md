---
name: apisguru-apis-azure-com-sql-serverdnsaliases-2017-03-01-pr-f5739
description: Call the SqlManagementClient API (version 2017-03-01-preview, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-sql-serverdnsaliases-2017-03-01-preview-swagger. Use when a task mentions SqlManagementClient or operations such as ServerDnsAliasesListByServer, ServerDnsAliasesGet, ServerDnsAliasesCreateOrUpdate.
---

# SqlManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SqlManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-sql-serverdnsaliases-2017-03-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-sql-serverdnsaliases-2017-03-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `ServerDnsAliasesListByServer` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/dnsAliases`: Gets a list of server DNS aliases for a server.
- `ServerDnsAliasesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/dnsAliases/{dnsAliasName}`: Gets a server DNS alias.
- `ServerDnsAliasesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/dnsAliases/{dnsAliasName}`: Creates a server dns alias.
- `ServerDnsAliasesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/dnsAliases/{dnsAliasName}`: Deletes the server DNS alias with the given name.
- `ServerDnsAliasesAcquire` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/dnsAliases/{dnsAliasName}/acquire`: Acquires server DNS alias from another server.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-sql-serverdnsaliases-2017-03-01-preview-swagger/`.
