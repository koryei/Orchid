---
name: apisguru-apis-skynewz-api-fortnite-herokuapp-com-3-1-5-swagger
description: Call the FORTNITE REST API API (version 3.1.5, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-skynewz-api-fortnite.herokuapp.com-3.1.5-swagger. Use when a task mentions FORTNITE REST API or operations such as GET /check, GET /news, POST /oauth/token.
---

# FORTNITE REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the FORTNITE REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-skynewz-api-fortnite.herokuapp.com-3.1.5-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-skynewz-api-fortnite.herokuapp.com-3.1.5-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://skynewz-api-fortnite.herokuapp.com/api`.
4. Authentication: API key (`Bearer`).

## Operations (9)

- `GET /check`: Get Fortnite game status
- `GET /news`: Get Fortnite News
- `POST /oauth/token`: Get a Bearer token
- `GET /pve/info`: Get Fortnite PVE Info (storm, etc)
- `GET /pve/user/{username}`: Get PVE Stat by given username
- `GET /stats/id/{plateform}/{id}`: Get user's stats by user id
- `GET /stats/{plateform}/{username}`: Get user's stats by username
- `GET /store`: Get Fortnite Store
- `GET /user/{plateform}/{username}`: Get a user by username

## Verify

Run `bun test` inside `packages/apisguru-apis-skynewz-api-fortnite.herokuapp.com-3.1.5-swagger/`.
