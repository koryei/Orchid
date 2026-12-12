---
name: apisguru-apis-azure-com-authorization-authorization-elevat-eb234
description: Call the AuthorizationManagementClient API (version 2015-07-01, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-authorization-authorization-elevateaccesscalls-2015-07-01-swagger. Use when a task mentions AuthorizationManagementClient or operations such as GlobalAdministratorElevateAccess.
---

# AuthorizationManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AuthorizationManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-authorization-authorization-elevateaccesscalls-2015-07-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-authorization-authorization-elevateaccesscalls-2015-07-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (1)

- `GlobalAdministratorElevateAccess` — `POST /providers/Microsoft.Authorization/elevateAccess`: Elevates access for a Global Administrator.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-authorization-authorization-elevateaccesscalls-2015-07-01-swagger/`.
