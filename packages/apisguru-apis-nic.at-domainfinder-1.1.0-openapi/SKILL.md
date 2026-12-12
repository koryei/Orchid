---
name: apisguru-apis-nic-at-domainfinder-1-1-0-openapi
description: Call the nic.at Domainfinder API Documentation API (version 1.1.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nic.at-domainfinder-1.1.0-openapi. Use when a task mentions nic.at Domainfinder API Documentation or operations such as GET /api/v1/suggest.
---

# nic.at Domainfinder API Documentation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the nic.at Domainfinder API Documentation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nic.at-domainfinder-1.1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nic.at-domainfinder-1.1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `GET /api/v1/suggest`: Get .at domain name suggestions

## Verify

Run `bun test` inside `packages/apisguru-apis-nic.at-domainfinder-1.1.0-openapi/`.
