---
name: apisguru-apis-blazemeter-com-4-swagger
description: Call the Blazemeter API Explorer API (version 4, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-blazemeter.com-4-swagger. Use when a task mentions Blazemeter API Explorer or operations such as activesessions, panicterminate, retrieveCollections.
---

# Blazemeter API Explorer

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Blazemeter API Explorer API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-blazemeter.com-4-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-blazemeter.com-4-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://a.blazemeter.com/api/v4`.
4. Authentication: API key (`apiKey`).

## Operations (14)

- `activesessions` — `GET /user/active/sessions`
- `panicterminate` — `POST /user/active/terminate`
- `retrieveCollections` — `GET /user/collections`: List organization multi-tests
- `retrieveInvites` — `GET /user/invites`
- `retrieveLocations` — `GET /user/locations`: Get user available locations
- `retrieveMasters` — `GET /user/masters`: List user private masters
- `PUT /user/password`: Update user name
- `POST /user/password`: Update user name
- `PATCH /user/password`: Update user name
- `retrieveProjects` — `GET /user/projects`: Get user projects
- `registerretrieve` — `GET /user/register`: Registration
- `register` — `POST /user/register`: Registration
- `retrieveTests` — `GET /user/tests`: List user private tests
- `top` — `GET /user/top`

## Verify

Run `bun test` inside `packages/apisguru-apis-blazemeter.com-4-swagger/`.
