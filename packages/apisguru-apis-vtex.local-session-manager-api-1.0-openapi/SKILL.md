---
name: apisguru-apis-vtex-local-session-manager-api-1-0-openapi
description: Call the Session Manager API API (version 1.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-session-manager-api-1.0-openapi. Use when a task mentions Session Manager API or operations such as GetSegment, GetSession, Createnewsession.
---

# Session Manager API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Session Manager API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-session-manager-api-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-session-manager-api-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (4)

- `GetSegment` — `GET /segments`: Get Segment
- `GetSession` — `GET /sessions`: Get Session
- `Createnewsession` — `POST /sessions`: Create new session
- `Editsession` — `PATCH /sessions`: Edit session

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-session-manager-api-1.0-openapi/`.
