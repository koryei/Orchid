---
name: apisguru-apis-googleapis-com-readerrevenuesubscriptionlink-80089
description: Call the Reader Revenue Subscription Linking API API (version v1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-readerrevenuesubscriptionlinking-v1-openapi. Use when a task mentions Reader Revenue Subscription Linking API or operations such as readerrevenuesubscriptionlinking.publications.readers.getEntitlements, readerrevenuesubscriptionlinking.publications.readers.delete, readerrevenuesubscriptionlinking.publications.readers.updateEntitlements.
---

# Reader Revenue Subscription Linking API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Reader Revenue Subscription Linking API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-readerrevenuesubscriptionlinking-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-readerrevenuesubscriptionlinking-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://readerrevenuesubscriptionlinking.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (3)

- `readerrevenuesubscriptionlinking.publications.readers.getEntitlements` — `GET /v1/{name}`: Gets the reader entitlements for a publication reader.
- `readerrevenuesubscriptionlinking.publications.readers.delete` — `DELETE /v1/{name}`: Removes a publication reader, effectively severing the association with a Google user.
- `readerrevenuesubscriptionlinking.publications.readers.updateEntitlements` — `PATCH /v1/{name}`: Updates the reader entitlements for a publication reader.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-readerrevenuesubscriptionlinking-v1-openapi/`.
