---
name: apisguru-apis-mastercard-com-bintableresource-1-0-swagger
description: Call the MasterCard Bin Table Listing API (version 1.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mastercard.com-bintableresource-1.0-swagger. Use when a task mentions MasterCard Bin Table Listing or operations such as GET /binlisting.
---

# MasterCard Bin Table Listing

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MasterCard Bin Table Listing API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mastercard.com-bintableresource-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mastercard.com-bintableresource-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.mastercard.com/fraud/mtf/bintable/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `GET /binlisting`: BIN Table Listing file

## Verify

Run `bun test` inside `packages/apisguru-apis-mastercard.com-bintableresource-1.0-swagger/`.
