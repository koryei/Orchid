# Microsoft NetApp

<!-- orchid-docs: polished -->

> Microsoft NetApp Azure Resource Provider specification

| | |
|---|---|
| **Package** | `apisguru-apis-azure.com-netapp-2019-10-01-swagger` |
| **API version** | 2019-10-01 |
| **Operations** | 29 |
| **Base URL** | `https://management.azure.com` |
| **Authentication** | OAuth 2.0 bearer token (the `azure_auth` scheme in the spec) |

## What is in this package

Orchid generated this package from the OpenAPI document `specs/valid/apisguru-apis-azure.com-netapp-2019-10-01-swagger.json`.
An OpenAPI document is a machine-readable description of a web API.
The package gives you two ways to call the same API:

- `src/client.ts` — a zero-dependency TypeScript SDK built only on web standards (`fetch`, `URL`, `Headers` and `AbortController`). It exports `SDK_ENDPOINTS`, one entry for every operation below, and the `OrchidClient` class.
- `src/mcp.ts` — a Model Context Protocol (MCP) server that lets an AI assistant call the API. MCP is a standard way for an assistant to use tools it did not write itself. It exports `MCP_TOOLS`, one tool per operation, each with a strict Zod input schema, plus `MCP_SERVER`, `createMcpTools` and `createMcpServer`.
- `src/index.ts` — re-exports both.
- `test/sdk.test.ts` — mock-HTTP tests for the SDK methods and the MCP tool handlers. A mock server answers the HTTP calls, so the tests never reach Azure.

## Quick start

Create a client, then call any operation method.
The `accessToken` option accepts a string or a function that returns the token, so you can refresh it lazily.
The subscription ID can be set once on the client and is used whenever an operation does not receive one.

```ts
import { ApiError, OrchidClient } from "@orchid/apisguru-apis-azure.com-netapp-2019-10-01-swagger";

const client = new OrchidClient({
  accessToken: async () => process.env.AZURE_ACCESS_TOKEN ?? "",
  subscriptionId: process.env.AZURE_SUBSCRIPTION_ID ?? "",
});

try {
  const accounts = await client.listAccounts({ resourceGroupName: "myRG" });
  for (const account of accounts.value ?? []) {
    console.log(account.name, account.location);
  }
} catch (error) {
  if (error instanceof ApiError) {
    console.error(error.status, error.message);
  } else {
    throw error;
  }
}
```

The MCP server wraps the same client.
Each tool takes the path parameters as fields and returns the API reply as a JSON text block.

```ts
import { createMcpServer, OrchidClient } from "@orchid/apisguru-apis-azure.com-netapp-2019-10-01-swagger";

const server = createMcpServer(new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID ?? "" }));
const result = await server.callTool("netapp_accounts_list", {
  subscriptionId: process.env.AZURE_SUBSCRIPTION_ID ?? "",
  resourceGroupName: "myRG",
});
console.log(result.content[0]?.text);
```

## Operations (29)

Every row below is one entry in `SDK_ENDPOINTS` and one tool in `MCP_TOOLS`.
The operation ID is the identifier used by the OpenAPI document.

| Method | Path | Operation ID | What it does |
|---|---|---|---|
| `GET` | `/providers/Microsoft.NetApp/operations` | `Operations_List` | Describes the Resource Provider |
| `POST` | `/subscriptions/{subscriptionId}/providers/Microsoft.NetApp/locations/{location}/checkFilePathAvailability` | `NetAppResource_CheckFilePathAvailability` | Check file path availability |
| `POST` | `/subscriptions/{subscriptionId}/providers/Microsoft.NetApp/locations/{location}/checkNameAvailability` | `NetAppResource_CheckNameAvailability` | Check resource name availability |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts` | `Accounts_List` | Describe all NetApp Accounts in a resource group |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}` | `Accounts_Get` | Describe a NetApp Account |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}` | `Accounts_CreateOrUpdate` | Create or update a NetApp account |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}` | `Accounts_Delete` | Delete a NetApp account |
| `PATCH` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}` | `Accounts_Update` | Update a NetApp account |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools` | `Pools_List` | Describe all Capacity Pools |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}` | `Pools_Get` | Describe a Capacity Pool |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}` | `Pools_CreateOrUpdate` | Create or Update the specified capacity pool within the resource group |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}` | `Pools_Delete` | Delete a capacity pool |
| `PATCH` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}` | `Pools_Update` | Update a capacity pool |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes` | `Volumes_List` | Describe all volumes |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}` | `Volumes_Get` | Describe a volume |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}` | `Volumes_CreateOrUpdate` | Create or Update a volume |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}` | `Volumes_Delete` | Delete a volume |
| `PATCH` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}` | `Volumes_Update` | Update a volume |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/authorizeReplication` | `Volumes_AuthorizeReplication` | Authorize source volume replication |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/breakReplication` | `Volumes_BreakReplication` | Break volume replication |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/deleteReplication` | `Volumes_DeleteReplication` | Delete volume replication |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/mountTargets` | `MountTargets_List` | Describe all mount targets |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/replicationStatus` | `Volumes_ReplicationStatus` | Get volume replication status |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/resyncReplication` | `Volumes_ResyncReplication` | Resync volume replication |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots` | `Snapshots_List` | Describe all snapshots |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}` | `Snapshots_Get` | Describe a snapshot |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}` | `Snapshots_Create` | Create a snapshot |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}` | `Snapshots_Delete` | Delete a snapshot |
| `PATCH` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}` | `Snapshots_Update` | Update a snapshot |

## Client options

`new OrchidClient(options)` accepts `baseUrl`, `apiVersion`, `subscriptionId`, `accessToken`, `headers`, `timeoutMs`, `maxRetries`, `baseDelayMs` and `fetch`.
The defaults are the Azure public cloud host, API version `2019-10-01`, a 15 second timeout per attempt and 2 retries.
`createClient(options)` is a shortcut for the same constructor.
The `fetch` option lets you inject your own HTTP function, which is how the tests run without a network.

## Errors and retries

A failed call rejects with `ApiError`, which carries the HTTP `status` and the parsed response `body`.
The client retries a request on status 429, 502, 503 or 504, and on network failures, up to `maxRetries` times.
It waits for the `Retry-After` header when the server sends one, and backs off otherwise.
A 4xx response other than 429 is not retried.

## Safety notes

The client treats every input as untrusted.
Path values are checked and single-segment encoded, so a value such as `../other` is rejected instead of escaping its part of the URL.
The base URL must be `http` or `https` and cannot carry credentials.
Query names and header names and values are validated, so a header value containing a carriage return or line feed is refused.
Request bodies are copied into bounded, null-prototype containers before they are sent.
Error messages are redacted so a bearer token cannot leak into a log.

## Check it yourself

From this folder run the tests with `bun test`.

See also: [`SKILL.md`](SKILL.md) (a short guide written for AI assistants) and the [package catalog](../../CATALOG.md).
