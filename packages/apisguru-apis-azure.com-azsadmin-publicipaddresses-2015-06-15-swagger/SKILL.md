---
name: apisguru-apis-azure-com-azsadmin-publicipaddresses-2015-06-fc9bc
description: Call the NetworkAdminManagementClient API (version 2015-06-15, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-publicipaddresses-2015-06-15-swagger. Use when a task mentions NetworkAdminManagementClient or operations such as PublicIPAddressesList.
---

# NetworkAdminManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkAdminManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-publicipaddresses-2015-06-15-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-publicipaddresses-2015-06-15-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adminmanagement.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (1)

- `PublicIPAddressesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/adminPublicIpAddresses`: List of public ip addresses.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-publicipaddresses-2015-06-15-swagger/`.
