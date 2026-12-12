---
name: apisguru-apis-adyen-com-dataprotectionservice-1-openapi
description: Call the Adyen Data Protection API API (version 1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-adyen.com-dataprotectionservice-1-openapi. Use when a task mentions Adyen Data Protection API or operations such as post-requestSubjectErasure.
---

# Adyen Data Protection API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Adyen Data Protection API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-adyen.com-dataprotectionservice-1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-adyen.com-dataprotectionservice-1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://ca-test.adyen.com/ca/services/DataProtectionService/v1`.
4. Authentication: API key (`ApiKeyAuth`), HTTP Basic (`BasicAuth`).

## Operations (1)

- `post-requestSubjectErasure` — `POST /requestSubjectErasure`: Submit a Subject Erasure Request.

## Verify

Run `bun test` inside `packages/apisguru-apis-adyen.com-dataprotectionservice-1-openapi/`.
