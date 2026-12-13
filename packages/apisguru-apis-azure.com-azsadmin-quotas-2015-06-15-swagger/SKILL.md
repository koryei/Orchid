---
name: apisguru-apis-azure-com-azsadmin-quotas-2015-06-15-swagger
description: Call the NetworkAdminManagementClient API (version 2015-06-15, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-quotas-2015-06-15-swagger. Use when a task mentions NetworkAdminManagementClient or operations such as QuotasList, QuotasGet, QuotasCreateOrUpdate.
---

# NetworkAdminManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkAdminManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-quotas-2015-06-15-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-quotas-2015-06-15-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adminmanagement.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `QuotasList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/locations/{location}/quotas`: List all quotas.
- `QuotasGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/locations/{location}/quotas/{resourceName}`: Get a quota by name.
- `QuotasCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/locations/{location}/quotas/{resourceName}`: Create or update a quota.
- `QuotasDelete` — `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/locations/{location}/quotas/{resourceName}`: Delete a quota by name.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-quotas-2015-06-15-swagger/`.
