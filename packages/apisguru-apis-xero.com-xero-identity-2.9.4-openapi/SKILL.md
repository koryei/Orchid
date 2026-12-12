---
name: apisguru-apis-xero-com-xero-identity-2-9-4-openapi
description: Call the Xero OAuth 2 Identity Service API API (version 2.9.4, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-xero.com-xero-identity-2.9.4-openapi. Use when a task mentions Xero OAuth 2 Identity Service API or operations such as getConnections, deleteConnection.
---

# Xero OAuth 2 Identity Service API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Xero OAuth 2 Identity Service API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-xero.com-xero-identity-2.9.4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-xero.com-xero-identity-2.9.4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.xero.com`.
4. Authentication: HTTP Basic (`BasicAuth`), OAuth 2.0 (`OAuth2`).

## Operations (2)

- `getConnections` — `GET /Connections`: Retrieves the connections for this user
- `deleteConnection` — `DELETE /Connections/{id}`: Deletes a connection for this user (i.e. disconnect a tenant)

## Verify

Run `bun test` inside `packages/apisguru-apis-xero.com-xero-identity-2.9.4-openapi/`.
