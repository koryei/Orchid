---
name: apisguru-apis-crediwatch-com-covid19-1-3-0-openapi
description: Call the Crediwatch's Covid APIs API (version 1.3.0, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-crediwatch.com-covid19-1.3.0-openapi. Use when a task mentions Crediwatch's Covid APIs or operations such as statuscallapiv1statuscallget, statusskuapiv1statusskuget, verifynameapiv1verifynameget.
---

# Crediwatch's Covid APIs

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Crediwatch's Covid APIs API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-crediwatch.com-covid19-1.3.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-crediwatch.com-covid19-1.3.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: none declared in the OpenAPI document.

## Operations (5)

- `statuscallapiv1statuscallget` — `GET /api/v1/status/call`: Status Call
- `statusskuapiv1statusskuget` — `GET /api/v1/status/sku`: Status Sku
- `verifynameapiv1verifynameget` — `GET /api/v1/verify/name`: Verify Name
- `verifybusinessapiv1verifyphoneget` — `GET /api/v1/verify/phone`: Verify Business
- `verifyskuapiv1verifyskuget` — `GET /api/v1/verify/sku`: Verify Sku

## Verify

Run `bun test` inside `packages/apisguru-apis-crediwatch.com-covid19-1.3.0-openapi/`.
