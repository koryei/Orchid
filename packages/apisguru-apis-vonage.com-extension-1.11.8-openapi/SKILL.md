---
name: apisguru-apis-vonage-com-extension-1-11-8-openapi
description: Call the Extension API API (version 1.11.8, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vonage.com-extension-1.11.8-openapi. Use when a task mentions Extension API or operations such as ExtensionCtrl.getAccountExtensions, ExtensionCtrl.getAccountExtensionByID.
---

# Extension API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Extension API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vonage.com-extension-1.11.8-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vonage.com-extension-1.11.8-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.vonage.com/t/vbc.prod/provisioning`.
4. Authentication: HTTP Bearer (`bearerAuth`).

## Operations (2)

- `ExtensionCtrl.getAccountExtensions` — `GET /api/accounts/{account_id}/extensions`: Get account extensions data by account ID
- `ExtensionCtrl.getAccountExtensionByID` — `GET /api/accounts/{account_id}/extensions/{extension_number}`: Get extension data by account ID and extension number

## Verify

Run `bun test` inside `packages/apisguru-apis-vonage.com-extension-1.11.8-openapi/`.
