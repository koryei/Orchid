---
name: apisguru-apis-thenounproject-com-1-0-0-swagger
description: Call the The Noun Project API (version 1.0.0, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-thenounproject.com-1.0.0-swagger. Use when a task mentions The Noun Project or operations such as getCollectionById, getCollectionIconsById, getCollectionBySlug.
---

# The Noun Project

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the The Noun Project API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-thenounproject.com-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-thenounproject.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.thenounproject.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (13)

- `getCollectionById` — `GET /collection/{id}`: Get collection by id
- `getCollectionIconsById` — `GET /collection/{id}/icons`: Get collection icons by id
- `getCollectionBySlug` — `GET /collection/{slug}`: Get collection by slug
- `getCollectionIconsBySlug` — `GET /collection/{slug}/icons`: Get collection icons by slug
- `getAllCollections` — `GET /collections`: Get all collections
- `getIconById` — `GET /icon/{id}`: Get icon by id
- `getIconByTerm` — `GET /icon/{term}`: Get icon by term
- `getRecentIcons` — `GET /icons/recent_uploads`: Get recent icons
- `getIconsByTerm` — `GET /icons/{term}`: Get icons by term
- `getApiQuotaStatus` — `GET /oauth/usage`: Get api quota status
- `getUserCollections` — `GET /user/{user_id}/collections`: Get user collections
- `getUserCollection` — `GET /user/{user_id}/collections/{slug}`: Get user collection
- `getUserUploadsWithUser` — `GET /user/{username}/uploads`: Get user uploads with user

## Verify

Run `bun test` inside `packages/apisguru-apis-thenounproject.com-1.0.0-swagger/`.
