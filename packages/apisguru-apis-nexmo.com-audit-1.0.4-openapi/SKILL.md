---
name: apisguru-apis-nexmo-com-audit-1-0-4-openapi
description: Call the Audit API API (version 1.0.4, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nexmo.com-audit-1.0.4-openapi. Use when a task mentions Audit API or operations such as getEvents, getEventsOptions, getEvent.
---

# Audit API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Audit API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nexmo.com-audit-1.0.4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nexmo.com-audit-1.0.4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.nexmo.com/beta/audit`.
4. Authentication: HTTP Basic (`basicAuth`).

## Operations (3)

- `getEvents` — `GET /events`: Retrieve audit events
- `getEventsOptions` — `OPTIONS /events`: Retrieve audit event types
- `getEvent` — `GET /events/{id}`: Retrieve individual audit event

## Verify

Run `bun test` inside `packages/apisguru-apis-nexmo.com-audit-1.0.4-openapi/`.
