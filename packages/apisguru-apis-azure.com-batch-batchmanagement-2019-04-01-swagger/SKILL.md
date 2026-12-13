---
name: apisguru-apis-azure-com-batch-batchmanagement-2019-04-01-swagger
description: Manage Azure Batch accounts, pools, applications, application packages and certificates. Use when a task mentions BatchManagement, an Azure Batch account, a Batch pool, or operations such as BatchAccount_Get, Pool_Create, Pool_StopResize or Certificate_CancelDeletion. Gives a typed TypeScript SDK and 35 MCP tools with no SDK runtime dependencies.
---

# BatchManagement

<!-- orchid-docs: polished -->

This package wraps the Azure Batch Management API (`Microsoft.Batch`, version `2019-04-01`). That API manages the Azure resources: Batch accounts, the pools, applications, packages and certificates inside them, and the keys and quotas that go with them. It does not run jobs or tasks; those belong to the separate Batch data-plane API.

## When to use this

Use it when a request sounds like one of these:

- "List my Batch accounts in this subscription" or "list the Batch accounts in resource group `rg-batch`" (`batchAccountList`, `batchAccountListByResourceGroup`).
- "Create a Batch account named `sampleacct` in `japaneast`" (`batchAccountCreate`), or "delete the account" (`batchAccountDelete`).
- "Is the name `sampleacct` available in `japaneast`?" (`locationCheckNameAvailability`).
- "How many Batch accounts can I still create in `japaneast`?" (`locationGetQuotas`).
- "Show the keys for `sampleacct`" (`batchAccountGetKeys`), or "regenerate the primary key" (`batchAccountRegenerateKey`).
- "Create a pool with 4 dedicated nodes on `STANDARD_D4`" (`poolCreate`), "resize a pool" (`poolUpdate`), "stop the resize" (`poolStopResize`) or "turn off autoscale" (`poolDisableAutoScale`).
- "Add an application and activate package version `1.0`" (`applicationCreate`, `applicationPackageCreate`, `applicationPackageActivate`).
- "A certificate delete failed, cancel it" (`certificateCancelDeletion`).

Do not use it for jobs, tasks or compute-node file access. Those are outside this API.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-batch-batchmanagement-2019-04-01-swagger/src/client.ts`. Create it with `createClient(options)` or `new OrchidClient(options)`. `SDK_ENDPOINTS` lists every operation as `{ method, path, operationId }`, and each operation is a method named in camel case from its operation ID (`Pool_Create` becomes `poolCreate`).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-batch-batchmanagement-2019-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation, named in snake case (`pool_create`), with a strict Zod input schema. `MCP_SERVER.callTool(name, input)` runs one.
3. Arguments: path parameters first as an object, then the request body or list query (`maxresults`, `select`, `filter`) where the API has one, then optional `RequestOptions` (`apiVersion`, `ifMatch`, `ifNoneMatch`, `signal`).
4. Base URL: `https://management.azure.com`. Every request carries `api-version=2019-04-01` unless you override it.
5. Authentication: OAuth 2.0 (`azure_auth`, Azure Active Directory implicit flow, `user_impersonation` scope). Pass a token with `tokenProvider`; it is called before each request, so short-lived tokens can be refreshed.

## Operations at a glance (35)

- Accounts (9): `batchAccountList`, `batchAccountListByResourceGroup`, `batchAccountGet`, `batchAccountCreate`, `batchAccountUpdate`, `batchAccountDelete`, `batchAccountGetKeys`, `batchAccountRegenerateKey`, `batchAccountSynchronizeAutoStorageKeys`.
- Provider and location (3): `operationsList`, `locationCheckNameAvailability`, `locationGetQuotas`.
- Applications (5): `applicationList`, `applicationGet`, `applicationCreate`, `applicationUpdate`, `applicationDelete`.
- Application packages (5): `applicationPackageList`, `applicationPackageGet`, `applicationPackageCreate`, `applicationPackageActivate`, `applicationPackageDelete`.
- Certificates (6): `certificateListByBatchAccount`, `certificateGet`, `certificateCreate`, `certificateUpdate`, `certificateDelete`, `certificateCancelDeletion`.
- Pools (7): `poolListByBatchAccount`, `poolGet`, `poolCreate`, `poolUpdate`, `poolDelete`, `poolDisableAutoScale`, `poolStopResize`.

The full method and path table is in [`README.md`](README.md).

## Things to know

- Many operations are long-running in Azure (create or delete an account, pool or certificate) and can answer `202` before the work is done. The SDK returns that response; poll the resource if you need the final state.
- Conditional updates: pass `{ ifMatch: "*" }` (or an ETag) to `poolUpdate`, `certificateUpdate` and similar methods. `ifNoneMatch: "*"` creates only when the resource does not exist.
- Errors: non-2xx responses throw `ApiError` with `status` and `body`. Retries cover 429, 502, 503, 504 and network errors only.

## Verify

Run `bun test` and `bun run typecheck` inside `packages/apisguru-apis-azure.com-batch-batchmanagement-2019-04-01-swagger/`.
