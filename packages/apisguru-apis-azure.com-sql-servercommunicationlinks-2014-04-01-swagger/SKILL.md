---
name: apisguru-apis-azure-com-sql-servercommunicationlinks-2014-2c64e
description: Call the Azure SQL Database API (version 2014-04-01, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-sql-servercommunicationlinks-2014-04-01-swagger. Use when a task mentions Azure SQL Database or operations such as ServerCommunicationLinksListByServer, ServerCommunicationLinksGet, ServerCommunicationLinksCreateOrUpdate.
---

# Azure SQL Database

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure SQL Database API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-sql-servercommunicationlinks-2014-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-sql-servercommunicationlinks-2014-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `ServerCommunicationLinksListByServer` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/communicationLinks`: Gets a list of server communication links.
- `ServerCommunicationLinksGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/communicationLinks/{communicationLinkName}`: Returns a server communication link.
- `ServerCommunicationLinksCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/communicationLinks/{communicationLinkName}`: Creates a server communication link.
- `ServerCommunicationLinksDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/communicationLinks/{communicationLinkName}`: Deletes a server communication link.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-sql-servercommunicationlinks-2014-04-01-swagger/`.
