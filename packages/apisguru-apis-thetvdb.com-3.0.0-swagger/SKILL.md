---
name: apisguru-apis-thetvdb-com-3-0-0-swagger
description: Call the TheTVDB API v3 API (version 3.0.0, 32 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-thetvdb.com-3.0.0-swagger. Use when a task mentions TheTVDB API v3 or operations such as GET /episodes/{id}, GET /languages, GET /languages/{id}.
---

# TheTVDB API v3

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the TheTVDB API v3 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-thetvdb.com-3.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-thetvdb.com-3.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/`.
4. Authentication: API key (`jwtToken`).

## Operations (25 of 32 shown)

- `GET /episodes/{id}`: Returns the full information for a given episode id.
- `GET /languages`: All available languages.
- `GET /languages/{id}`: Information about a particular language, given the language ID.
- `POST /login`: Returns a session token to be included in the rest of the requests.
- `GET /movies/{id}`: Returns a movies records that contains all information known about a particular movies id.
- `GET /movieupdates`: Returns all movies ids updated since a given timestamp.
- `GET /refresh_token`: Refreshes your current, valid JWT token and returns a new token.
- `GET /search/series`: Allows the user to search for a series based on the following parameters.
- `GET /search/series/params`: Returns an array of parameters to query by in the /search/series route.
- `GET /series/{id}`: Returns a series records that contains all information known about a particular series id.
- `HEAD /series/{id}`: Returns header information only about the given series ID.
- `GET /series/{id}/actors`: Returns actors for the given series id
- `GET /series/{id}/episodes`: All episodes for a given series.
- `GET /series/{id}/episodes/query`: This route allows the user to query against episodes for the given series.
- `GET /series/{id}/episodes/query/params`: Returns the allowed query keys for the /series/{id}/episodes/query route
- `GET /series/{id}/episodes/summary`: Returns a summary of the episodes and seasons available for the series.
- `GET /series/{id}/filter`: Returns a series records, filtered by the supplied comma-separated list of keys.
- `GET /series/{id}/filter/params`: Returns the list of keys available for the /series/{id}/filter route
- `GET /series/{id}/images`: Returns a summary of the images for a particular series
- `GET /series/{id}/images/query`: Query images for the given series ID.
- `GET /series/{id}/images/query/params`: Returns the allowed query keys for the /series/{id}/images/query route.
- `GET /updated/query`: Returns an array of series that have changed in a maximum of one week blocks since the provided…
- `GET /updated/query/params`: Returns an array of valid query keys for the /updated/query/params route.
- `GET /user`: Returns basic information about the currently authenticated user.
- `GET /user/favorites`: Returns an array of favorite series for a given user, will be a blank array if no favorites exist.

## Verify

Run `bun test` inside `packages/apisguru-apis-thetvdb.com-3.0.0-swagger/`.
