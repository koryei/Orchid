---
name: apisguru-apis-azure-com-apimanagement-apimquotas-2017-03-0-e6fd8
description: Call the ApiManagementClient API (version 2017-03-01, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-apimanagement-apimquotas-2017-03-01-swagger. Use when a task mentions ApiManagementClient or operations such as QuotaByCounterKeysList, QuotaByCounterKeysUpdate, QuotaByPeriodKeysGet.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-apimanagement-apimquotas-2017-03-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-apimanagement-apimquotas-2017-03-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: API key (`apimkey`).

## Operations (4)

- `QuotaByCounterKeysList` — `GET /quotas/{quotaCounterKey}`: Lists a collection of current quota counter periods associated with the counter-key configured in…
- `QuotaByCounterKeysUpdate` — `PATCH /quotas/{quotaCounterKey}`: Updates all the quota counter values specified with the existing quota counter key to a value in…
- `QuotaByPeriodKeysGet` — `GET /quotas/{quotaCounterKey}/{quotaPeriodKey}`: Gets the value of the quota counter associated with the counter-key in the policy for the specific…
- `QuotaByPeriodKeysUpdate` — `PATCH /quotas/{quotaCounterKey}/{quotaPeriodKey}`: Updates an existing quota counter value in the specified service instance.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-apimanagement-apimquotas-2017-03-01-swagger/`.
