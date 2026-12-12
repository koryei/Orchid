---
name: apisguru-apis-1password-com-events-1-2-0-openapi
description: Call the Events API API (version 1.2.0, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-1password.com-events-1.2.0-openapi. Use when a task mentions Events API or operations such as getAuthIntrospect, getAuditEvents, getItemUsages.
---

# Events API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Events API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-1password.com-events-1.2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-1password.com-events-1.2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://events.1password.com`.
4. Authentication: HTTP Bearer (`jwtsa`).

## Operations (5)

- `getAuthIntrospect` — `GET /api/auth/introspect`: Performs introspection of the provided Bearer JWT token
- `getAuditEvents` — `POST /api/v1/auditevents`: Retrieves audit events for actions performed by team members within a 1Password account
- `getItemUsages` — `POST /api/v1/itemusages`: Retrieves events for each usage of an item stored in a shared vault within a 1Password account
- `getSignInAttempts` — `POST /api/v1/signinattempts`: Retrieves events for both successful and failed attempts to sign into a 1Password account
- `getAuthIntrospectV2` — `GET /api/v2/auth/introspect`: Performs introspection of the provided Bearer JWT token

## Verify

Run `bun test` inside `packages/apisguru-apis-1password.com-events-1.2.0-openapi/`.
