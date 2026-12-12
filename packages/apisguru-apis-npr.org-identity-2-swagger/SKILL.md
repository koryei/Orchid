---
name: apisguru-apis-npr-org-identity-2-swagger
description: Call the NPR Identity Service API (version 2, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-npr.org-identity-2-swagger. Use when a task mentions NPR Identity Service or operations such as postFollowing, updateStations, getUser.
---

# NPR Identity Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NPR Identity Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-npr.org-identity-2-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-npr.org-identity-2-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://identity.api.npr.org`.
4. Authentication: OAuth 2.0 (`oauth2`).

## Operations (5)

- `postFollowing` — `POST /v2/following`: Update the following status of the logged-in user for a particular aggregation
- `updateStations` — `PUT /v2/stations`: Update the logged-in user's favorite station(s)
- `getUser` — `GET /v2/user`: Get the latest state information about the logged-in user
- `deleteUser` — `DELETE /v2/user`: Delete the user's account
- `inheritFromTempUser` — `POST /v2/user/inherit`: Copy listening data from a temporary user account to the logged-in user's account

## Verify

Run `bun test` inside `packages/apisguru-apis-npr.org-identity-2-swagger/`.
