---
name: apisguru-apis-easypdfserver-com-1-openapi
description: Call the EasyPDFServer API (version 1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-easypdfserver.com-1-openapi. Use when a task mentions EasyPDFServer or operations such as POST /make-pdf.
---

# EasyPDFServer

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the EasyPDFServer API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-easypdfserver.com-1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-easypdfserver.com-1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.easypdfserver.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `POST /make-pdf`: Generate a PDF from HTML or URL.

## Verify

Run `bun test` inside `packages/apisguru-apis-easypdfserver.com-1-openapi/`.
