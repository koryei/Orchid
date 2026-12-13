# PostgreSQLManagementClient

<!-- orchid-docs: polished -->

> The Microsoft Azure management API provides create, read, update, and delete functionality for Azure PostgreSQL resources including servers, databases, firewall rules, VNET rules, security alert policies, log files and configurations with new business model.

| | |
|---|---|
| **Package** | `apisguru-apis-azure.com-postgresql-2017-12-01-swagger` |
| **API version** | 2017-12-01 |
| **Operations** | 29 |
| **Base URL** | `https://management.azure.com` |
| **Authentication** | OAuth 2.0 (`azure_auth`) |

## What is in this package

This package is an [Orchid](../../README.md) client for the Azure Database for PostgreSQL management API. It was generated from the OpenAPI document `specs/valid/apisguru-apis-azure.com-postgresql-2017-12-01-swagger.json` and gives you two ways to call the same API:

- `src/client.ts` - a zero-dependency TypeScript SDK built only on web standards (`fetch`, `URL`, `Headers` and `AbortController`). It exports `SDK_ENDPOINTS`, one entry for every operation listed below, and the `OrchidClient` class.
- `src/mcp.ts` - a Model Context Protocol (MCP) server that lets an AI assistant call the API. It exports `MCP_TOOLS`, one tool per operation, each with a strict Zod input schema.
- `src/index.ts` - re-exports both, plus the shared types and security helpers.
- `test/sdk.test.ts` - mock-HTTP tests for the SDK methods and the MCP tool handlers.

## Quick start

Every server operation is scoped to one Azure subscription, so the client needs a subscription id. It also needs an Azure access token.

```ts
import { createClient } from "@orchid/apisguru-apis-azure.com-postgresql-2017-12-01-swagger";

const client = createClient({
  subscriptionId: process.env.AZURE_SUBSCRIPTION_ID ?? "",
  accessToken: process.env.AZURE_ACCESS_TOKEN ?? "",
});

const servers = await client.listServers();
for (const server of servers.value ?? []) {
  console.log(server.name, server.properties?.version);
}
```

`createClient` is a thin wrapper around `new OrchidClient(...)`. Methods that act on one server take the resource group and server name:

```ts
const server = await client.getServer({
  resourceGroupName: "my-resource-group",
  serverName: "my-server",
});
```

The API uses Azure Active Directory OAuth 2.0. Obtain the token outside this package, then pass it as a string, or as a function that returns a fresh token. When you pass a function, the SDK calls it once per request, even when the request is retried.

## Operations (29)

| Method | Path | Operation | What it does |
|---|---|---|---|
| `GET` | `/providers/Microsoft.DBforPostgreSQL/operations` | `OperationsList` | Lists all of the available REST API operations. |
| `POST` | `/subscriptions/{subscriptionId}/providers/Microsoft.DBforPostgreSQL/checkNameAvailability` | `CheckNameAvailabilityExecute` | Check the availability of name for resource |
| `GET` | `/subscriptions/{subscriptionId}/providers/Microsoft.DBforPostgreSQL/locations/{locationName}/performanceTiers` | `LocationBasedPerformanceTierList` | List all the performance tiers at specified location in a given subscription. |
| `GET` | `/subscriptions/{subscriptionId}/providers/Microsoft.DBforPostgreSQL/servers` | `ServersList` | List all the servers in a given subscription. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers` | `ServersListByResourceGroup` | List all the servers in a given resource group. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}` | `ServersGet` | Gets information about a server. |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}` | `ServersCreate` | Creates a new server, or will overwrite an existing server. |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}` | `ServersDelete` | Deletes a server. |
| `PATCH` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}` | `ServersUpdate` | Updates an existing server. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/Replicas` | `ReplicasListByServer` | List all the replicas for a given server. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/configurations` | `ConfigurationsListByServer` | List all the configurations in a given server. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/configurations/{configurationName}` | `ConfigurationsGet` | Gets information about a configuration of server. |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/configurations/{configurationName}` | `ConfigurationsCreateOrUpdate` | Updates a configuration of a server. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/databases` | `DatabasesListByServer` | List all the databases in a given server. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/databases/{databaseName}` | `DatabasesGet` | Gets information about a database. |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/databases/{databaseName}` | `DatabasesCreateOrUpdate` | Creates a new database or updates an existing database. |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/databases/{databaseName}` | `DatabasesDelete` | Deletes a database. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/firewallRules` | `FirewallRulesListByServer` | List all the firewall rules in a given server. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/firewallRules/{firewallRuleName}` | `FirewallRulesGet` | Gets information about a server firewall rule. |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/firewallRules/{firewallRuleName}` | `FirewallRulesCreateOrUpdate` | Creates a new firewall rule or updates an existing firewall rule. |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/firewallRules/{firewallRuleName}` | `FirewallRulesDelete` | Deletes a server firewall rule. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/logFiles` | `LogFilesListByServer` | List all the log files in a given server. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/restart` | `ServersRestart` | Restarts a server. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/securityAlertPolicies/{securityAlertPolicyName}` | `ServerSecurityAlertPoliciesGet` | Get a server's security alert policy. |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/securityAlertPolicies/{securityAlertPolicyName}` | `ServerSecurityAlertPoliciesCreateOrUpdate` | Creates or updates a threat detection policy. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/virtualNetworkRules` | `VirtualNetworkRulesListByServer` | Gets a list of virtual network rules in a server. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}` | `VirtualNetworkRulesGet` | Gets a virtual network rule. |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}` | `VirtualNetworkRulesCreateOrUpdate` | Creates or updates an existing virtual network rule. |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}` | `VirtualNetworkRulesDelete` | Deletes the virtual network rule with the given name. |

The Operation column uses the OpenAPI operation id. The matching SDK method for each row is the camelCase name in `src/client.ts` (for example `listServers` or `createOrUpdateFirewallRule`).

## Check it yourself

From this folder run the tests with `bun test`. The same checks run for every package before Orchid accepts it.

See also: [`SKILL.md`](SKILL.md) (a short guide written for AI assistants) and the [package catalog](../../CATALOG.md).
