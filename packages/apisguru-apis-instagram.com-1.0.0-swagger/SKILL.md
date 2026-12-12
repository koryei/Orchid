---
name: apisguru-apis-instagram-com-1-0-0-swagger
description: Call the Instagram API API (version 1.0.0, 27 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-instagram.com-1.0.0-swagger. Use when a task mentions Instagram API or operations such as GET /geographies/{geo-id}/media/recent, GET /locations/search, GET /locations/{location-id}.
---

# Instagram API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Instagram API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-instagram.com-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-instagram.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.instagram.com/v1`.
4. Authentication: API key (`apikey`), OAuth 2.0 (`instagramauth`).

## Operations (25 of 27 shown)

- `GET /geographies/{geo-id}/media/recent`: Get recent media from a custom geo-id.
- `GET /locations/search`: Search for a location by geographic coordinate.
- `GET /locations/{location-id}`: Get information about a location.
- `GET /locations/{location-id}/media/recent`: Get a list of recent media objects from a given location.
- `GET /media/popular`: Get a list of currently popular media.
- `GET /media/search`: Search for media in a given area.
- `GET /media/shortcode/{shortcode}`: Get information about a media object.
- `GET /media/{media-id}`: Get information about a media object.
- `GET /media/{media-id}/comments`: Get a list of recent comments on a media object.
- `POST /media/{media-id}/comments`: Create a comment on a media object.
- `DELETE /media/{media-id}/comments/{comment-id}`: Remove a comment.
- `GET /media/{media-id}/likes`: Get a list of users who have liked this media.
- `POST /media/{media-id}/likes`: Set a like on this media by the current user.
- `DELETE /media/{media-id}/likes`: Remove a like on this media by the current user.
- `GET /tags/search`: Search for tags by name.
- `GET /tags/{tag-name}`: Get information about a tag object.
- `GET /tags/{tag-name}/media/recent`: Get a list of recently tagged media.
- `GET /users/search`: Search for a user by name.
- `GET /users/self/feed`: See the authenticated user's feed.
- `GET /users/self/media/liked`: See the list of media liked by the authenticated user.
- `GET /users/self/requested-by`: List the users who have requested this user's permission to follow.
- `GET /users/{user-id}`: Get basic information about a user.
- `GET /users/{user-id}/followed-by`: Get the list of users this user is followed by.
- `GET /users/{user-id}/follows`: Get the list of users this user follows.
- `GET /users/{user-id}/media/recent`: Get the most recent media published by a user.

## Verify

Run `bun test` inside `packages/apisguru-apis-instagram.com-1.0.0-swagger/`.
