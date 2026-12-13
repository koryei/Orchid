---
name: apisguru-apis-azure-com-azsadmin-quotas-2015-12-01-preview-7c2e4
description: Call the Compute Admin Client API (version 2015-12-01-preview, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-quotas-2015-12-01-preview-swagger. Use when a task mentions Compute Admin Client or operations such as QuotasList, QuotasGet, QuotasCreateOrUpdate.
---

# Compute Admin Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Compute Admin Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-quotas-2015-12-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-quotas-2015-12-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adminmanagement.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `QuotasList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas`: Lists all quotas.
- `QuotasGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas/{quotaName}`: Returns the requested quota.
- `QuotasCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas/{quotaName}`: Creates or Updates a Quota.
- `QuotasDelete` — `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas/{quotaName}`: Deletes specified quota

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-quotas-2015-12-01-preview-swagger/`.
