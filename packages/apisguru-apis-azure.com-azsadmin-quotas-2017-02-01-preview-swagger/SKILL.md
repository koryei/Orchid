---
name: apisguru-apis-azure-com-azsadmin-quotas-2017-02-01-preview-28d5a
description: Call the KeyVaultManagementClient API (version 2017-02-01-preview, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-quotas-2017-02-01-preview-swagger. Use when a task mentions KeyVaultManagementClient or operations such as QuotasList.
---

# KeyVaultManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the KeyVaultManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-quotas-2017-02-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-quotas-2017-02-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (1)

- `QuotasList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.KeyVault.Admin/locations/{location}/quotas`: Get a list of all quota objects for KeyVault at a location.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-quotas-2017-02-01-preview-swagger/`.
