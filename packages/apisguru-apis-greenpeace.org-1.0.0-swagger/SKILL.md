---
name: apisguru-apis-greenpeace-org-1-0-0-swagger
description: Call the Greenwire Public API API (version 1.0.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-greenpeace.org-1.0.0-swagger. Use when a task mentions Greenwire Public API or operations such as GET /events, GET /events/{UUID}, GET /groups.
---

# Greenwire Public API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Greenwire Public API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-greenpeace.org-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-greenpeace.org-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://greenwire.greenpeace.org/api/public`.
4. Authentication: none declared in the OpenAPI document.

## Operations (6)

- `GET /events`: Return the upcoming events (e.g.
- `GET /events/{UUID}`: Get one Event object by specifying its UUID in the url path.
- `GET /groups`: Gets an array of Group object.
- `GET /groups/{UUID}`: Get one Group object by specifying its UUID in the url path.
- `GET /volunteers`: Gets an array of Volunteer object.
- `GET /volunteers/{UUID}`: Get one specific Volunteer object by specifying its UUID in the url path.

## Verify

Run `bun test` inside `packages/apisguru-apis-greenpeace.org-1.0.0-swagger/`.
