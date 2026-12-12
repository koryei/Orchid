---
name: apisguru-apis-azure-com-sql-firewallrules-2014-04-01-swagger
description: Call the Azure SQL Database server firewall rules API (version 2014-04-01, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-sql-firewallrules-2014-04-01-swagger. Use when a task mentions Azure SQL Database server firewall rules or operations such as FirewallRulesListByServer, FirewallRulesGet, FirewallRulesCreateOrUpdate.
---

# Azure SQL Database server firewall rules

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure SQL Database server firewall rules API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-sql-firewallrules-2014-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-sql-firewallrules-2014-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `FirewallRulesListByServer` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/firewallRules`: Returns a list of firewall rules.
- `FirewallRulesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/firewallRules/{firewallRuleName}`: Gets a firewall rule.
- `FirewallRulesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/firewallRules/{firewallRuleName}`: Creates or updates a firewall rule.
- `FirewallRulesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/firewallRules/{firewallRuleName}`: Deletes a firewall rule.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-sql-firewallrules-2014-04-01-swagger/`.
