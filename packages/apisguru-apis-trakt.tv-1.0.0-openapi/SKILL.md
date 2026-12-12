---
name: apisguru-apis-trakt-tv-1-0-0-openapi
description: Call the Trakt API API (version 1.0.0, 183 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-trakt.tv-1.0.0-openapi. Use when a task mentions Trakt API or operations such as GET /calendars/all/dvd/{startdate}/{days}, GET /calendars/all/movies/{startdate}/{days}, GET /calendars/all/shows/new/{startdate}/{days}.
---

# Trakt API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Trakt API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-trakt.tv-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-trakt.tv-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.trakt.tv`.
4. Authentication: OAuth 2.0 (`oauth2`).

## Operations (25 of 183 shown)

- `GET /calendars/all/dvd/{start_date}/{days}`: Get DVD releases
- `GET /calendars/all/movies/{start_date}/{days}`: Get movies
- `GET /calendars/all/shows/new/{start_date}/{days}`: Get new shows
- `GET /calendars/all/shows/premieres/{start_date}/{days}`: Get season premieres
- `GET /calendars/all/shows/{start_date}/{days}`: Get shows
- `Get DVD releases` — `GET /calendars/my/dvd/{start_date}/{days}`: Get DVD releases
- `Get movies` — `GET /calendars/my/movies/{start_date}/{days}`: Get movies
- `Get new shows` — `GET /calendars/my/shows/new/{start_date}/{days}`: Get new shows
- `Get season premieres` — `GET /calendars/my/shows/premieres/{start_date}/{days}`: Get season premieres
- `Get shows` — `GET /calendars/my/shows/{start_date}/{days}`: Get shows
- `Get certifications` — `GET /certifications/{type}`: Get certifications
- `Check into an item` — `POST /checkin`: Check into an item
- `Delete any active checkins` — `DELETE /checkin`: Delete any active checkins
- `Post a comment` — `POST /comments`: Post a comment
- `Get recently created comments` — `GET /comments/recent/{comment_type}/{type}`: Get recently created comments
- `Get trending comments` — `GET /comments/trending/{comment_type}/{type}`: Get trending comments
- `Get recently updated comments` — `GET /comments/updates/{comment_type}/{type}`: Get recently updated comments
- `Get a comment or reply` — `GET /comments/{id}`: Get a comment or reply
- `Update a comment or reply` — `PUT /comments/{id}`: Update a comment or reply
- `Delete a comment or reply` — `DELETE /comments/{id}`: Delete a comment or reply
- `Get the attached media item` — `GET /comments/{id}/item`: Get the attached media item
- `Like a comment` — `POST /comments/{id}/like`: Like a comment
- `Remove like on a comment` — `DELETE /comments/{id}/like`: Remove like on a comment
- `Get all users who liked a comment` — `GET /comments/{id}/likes`: Get all users who liked a comment
- `Get replies for a comment` — `GET /comments/{id}/replies`: Get replies for a comment

## Verify

Run `bun test` inside `packages/apisguru-apis-trakt.tv-1.0.0-openapi/`.
