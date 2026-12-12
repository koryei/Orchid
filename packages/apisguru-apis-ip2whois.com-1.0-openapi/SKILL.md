---
name: apisguru-apis-ip2whois-com-1-0-openapi
description: Call the IP2WHOIS Domain Lookup API (version 1.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ip2whois.com-1.0-openapi. Use when a task mentions IP2WHOIS Domain Lookup or operations such as GET /.
---

# IP2WHOIS Domain Lookup

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the IP2WHOIS Domain Lookup API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ip2whois.com-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ip2whois.com-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.ip2whois.com/v2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `GET /`: Lookup WHOIS information

## Verify

Run `bun test` inside `packages/apisguru-apis-ip2whois.com-1.0-openapi/`.
