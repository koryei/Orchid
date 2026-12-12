---
name: apisguru-apis-googleapis-com-gmailpostmastertools-v1beta1-27513
description: Call the Gmail Postmaster Tools API API (version v1beta1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-gmailpostmastertools-v1beta1-openapi. Use when a task mentions Gmail Postmaster Tools API or operations such as gmailpostmastertools.domains.list, gmailpostmastertools.domains.trafficStats.get, gmailpostmastertools.domains.trafficStats.list.
---

# Gmail Postmaster Tools API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Gmail Postmaster Tools API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-gmailpostmastertools-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-gmailpostmastertools-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://gmailpostmastertools.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (3)

- `gmailpostmastertools.domains.list` — `GET /v1beta1/domains`: Lists the domains that have been registered by the client.
- `gmailpostmastertools.domains.trafficStats.get` — `GET /v1beta1/{name}`: Get traffic statistics for a domain on a specific date.
- `gmailpostmastertools.domains.trafficStats.list` — `GET /v1beta1/{parent}/trafficStats`: List traffic statistics for all available days.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-gmailpostmastertools-v1beta1-openapi/`.
