# AppServicePlans API client

<!-- orchid-docs: polished -->

A TypeScript client and a Model Context Protocol (MCP) server for the Azure App
Service Plans resource provider, built from the OpenAPI document
`specs/valid/apisguru-apis-azure.com-web-appserviceplans-2016-09-01-swagger.json`.

| | |
|---|---|
| **Package** | `@orchid/apisguru-apis-azure.com-web-appserviceplans-2016-09-01-swagger` |
| **API version** | `2016-09-01` |
| **Operations** | 29 |
| **Base URL** | `https://management.azure.com` |
| **Authentication** | OAuth 2.0 implicit flow `azure_auth`, scope `user_impersonation` |
| **SDK runtime dependencies** | none: web-standard `fetch`, `URL`, `Headers`, `AbortController` |
| **MCP runtime dependency** | `zod` |

## What is in this package

- `src/client.ts`: the SDK. It exports `OrchidClient` and the `createClient`
  factory, `SDK_ENDPOINTS` (one `{ method, path, operationId }` entry per
  operation), `ApiError`, and the request and response types.
- `src/mcp.ts`: the MCP server. It exports `MCP_TOOLS`, `MCP_SERVER`,
  `createMcpTools` and `createMcpServer`. Each tool has a strict Zod input
  schema and a handler that calls the SDK.
- `src/guard.ts`: the input guards used before a request is sent (path
  segments, header names and values, query values, JSON shape, redaction).
  `src/index.ts` re-exports the SDK, the guards and the MCP server.
- `test/sdk.test.ts`: mock-HTTP tests for the SDK methods and the MCP tool
  handlers.

## Quick start

```ts
import { createClient, type AppServicePlan } from "@orchid/apisguru-apis-azure.com-web-appserviceplans-2016-09-01-swagger";

// An Azure Active Directory token with the user_impersonation scope.
const client = createClient({ accessToken: process.env.AZURE_ACCESS_TOKEN });

// GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/serverfarms
export async function listPlans(subscriptionId: string): Promise<AppServicePlan[]> {
  const plans = await client.list({ subscriptionId });
  return [...plans.value];
}

// GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}
export function getPlan(subscriptionId: string, resourceGroupName: string, name: string) {
  return client.get({ subscriptionId, resourceGroupName, name });
}
```

Defaults you can override in `createClient`:

- `baseUrl` is `https://management.azure.com`.
- `apiVersion` is `2016-09-01`. It is sent as the required `api-version`
  query parameter on every request.
- `timeoutMs` is 15000 per attempt, and `maxRetries` is 2.
- `accessToken` is a fixed token. `getAccessToken` is a lazy provider instead;
  concurrent calls share a single in-flight refresh.

Each call also accepts `{ signal }` as a second argument, so you can cancel it
with an `AbortController`.

## Operations (29)

| Method | Path | Operation | SDK method | What it does |
|---|---|---|---|---|
| `GET` | `/subscriptions/{subscriptionId}/providers/Microsoft.Web/serverfarms` | `AppServicePlans_List` | `list` | Get all App Service plans for a subscription. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms` | `AppServicePlans_ListByResourceGroup` | `listByResourceGroup` | Get all App Service plans in a resource group. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}` | `AppServicePlans_Get` | `get` | Get an App Service plan. |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}` | `AppServicePlans_CreateOrUpdate` | `createOrUpdate` | Creates or updates an App Service Plan. |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}` | `AppServicePlans_Delete` | `delete` | Delete an App Service plan. |
| `PATCH` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}` | `AppServicePlans_Update` | `update` | Creates or updates an App Service Plan. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/capabilities` | `AppServicePlans_ListCapabilities` | `listCapabilities` | List all capabilities of an App Service plan. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/hybridConnectionNamespaces/{namespaceName}/relays/{relayName}` | `AppServicePlans_GetHybridConnection` | `getHybridConnection` | Retrieve a Hybrid Connection in use in an App Service plan. |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/hybridConnectionNamespaces/{namespaceName}/relays/{relayName}` | `AppServicePlans_DeleteHybridConnection` | `deleteHybridConnection` | Delete a Hybrid Connection in use in an App Service plan. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/hybridConnectionNamespaces/{namespaceName}/relays/{relayName}/listKeys` | `AppServicePlans_ListHybridConnectionKeys` | `listHybridConnectionKeys` | Get the send key name and value of a Hybrid Connection. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/hybridConnectionNamespaces/{namespaceName}/relays/{relayName}/sites` | `AppServicePlans_ListWebAppsByHybridConnection` | `listWebAppsByHybridConnection` | Get all apps that use a Hybrid Connection in an App Service Plan. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/hybridConnectionPlanLimits/limit` | `AppServicePlans_GetHybridConnectionPlanLimit` | `getHybridConnectionPlanLimit` | Get the maximum number of Hybrid Connections allowed in an App Service plan. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/hybridConnectionRelays` | `AppServicePlans_ListHybridConnections` | `listHybridConnections` | Retrieve all Hybrid Connections in use in an App Service plan. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/metricdefinitions` | `AppServicePlans_ListMetricDefintions` | `listMetricDefinitions` | Get metrics that can be queried for an App Service plan, and their definitions. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/metrics` | `AppServicePlans_ListMetrics` | `listMetrics` | Get metrics for an App Service plan. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/restartSites` | `AppServicePlans_RestartWebApps` | `restartWebApps` | Restart all apps in an App Service plan. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/sites` | `AppServicePlans_ListWebApps` | `listWebApps` | Get all apps associated with an App Service plan. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/skus` | `AppServicePlans_GetServerFarmSkus` | `getServerFarmSkus` | Gets all selectable SKUs for a given App Service Plan |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/usages` | `AppServicePlans_ListUsages` | `listUsages` | Gets server farm usage information |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections` | `AppServicePlans_ListVnets` | `listVnets` | Get all Virtual Networks associated with an App Service plan. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections/{vnetName}` | `AppServicePlans_GetVnetFromServerFarm` | `getVnetFromServerFarm` | Get a Virtual Network associated with an App Service plan. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections/{vnetName}/gateways/{gatewayName}` | `AppServicePlans_GetVnetGateway` | `getVnetGateway` | Get a Virtual Network gateway. |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections/{vnetName}/gateways/{gatewayName}` | `AppServicePlans_UpdateVnetGateway` | `updateVnetGateway` | Update a Virtual Network gateway. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections/{vnetName}/routes` | `AppServicePlans_ListRoutesForVnet` | `listRoutesForVnet` | Get all routes that are associated with a Virtual Network in an App Service plan. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections/{vnetName}/routes/{routeName}` | `AppServicePlans_GetRouteForVnet` | `getRouteForVnet` | Get a Virtual Network route in an App Service plan. |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections/{vnetName}/routes/{routeName}` | `AppServicePlans_CreateOrUpdateVnetRoute` | `createOrUpdateVnetRoute` | Create or update a Virtual Network route in an App Service plan. |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections/{vnetName}/routes/{routeName}` | `AppServicePlans_DeleteVnetRoute` | `deleteVnetRoute` | Delete a Virtual Network route in an App Service plan. |
| `PATCH` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections/{vnetName}/routes/{routeName}` | `AppServicePlans_UpdateVnetRoute` | `updateVnetRoute` | Create or update a Virtual Network route in an App Service plan. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/workers/{workerName}/reboot` | `AppServicePlans_RebootWorker` | `rebootWorker` | Reboot a worker machine in an App Service plan. |

## Behaviour you can rely on

- A non-2xx response throws `ApiError`, which carries `status` and the parsed
  response `body`.
- `429`, `502`, `503` and `504` responses, and network failures, are retried up
  to `maxRetries` times. A `Retry-After` header is honoured, capped at 2
  seconds.
- Malformed JSON in a successful response throws `ApiError` with status 200.
- Path parameters are percent-encoded, and unsafe header values or JSON bodies
  are rejected before the request is sent.
- An aborted call throws the caller's abort reason and is never retried.

## MCP tools

Every operation is also an MCP tool with an `app_service_plans_` prefix, for
example `app_service_plans_list` or `app_service_plans_reboot_worker`. Each
tool takes a strict input object (unknown fields are rejected) and returns a
text result, or `isError: true` with a message when validation or the HTTP call
fails.

## Check it yourself

From this folder run `bun test` for the tests and `npm run typecheck` for the
strict TypeScript check. The same checks run for every package before Orchid
accepts it.

See also: [`SKILL.md`](SKILL.md) (a short guide written for AI assistants) and
the [package catalog](../../CATALOG.md).
