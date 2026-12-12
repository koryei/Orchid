---
name: apisguru-apis-soundcloud-com-1-0-0-openapi
description: Call the SoundCloud Public API Specification API (version 1.0.0, 59 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-soundcloud.com-1.0.0-openapi. Use when a task mentions SoundCloud Public API Specification or operations such as GET /connect, POST /likes/playlists/{playlistid}, DELETE /likes/playlists/{playlistid}.
---

# SoundCloud Public API Specification

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SoundCloud Public API Specification API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-soundcloud.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-soundcloud.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.soundcloud.com`.
4. Authentication: API key (`AuthHeader`), API key (`ClientId`).

## Operations (25 of 59 shown)

- `GET /connect`: The OAuth2 authorization endpoint. Your app redirects a user to this endpoint, allowing them to…
- `POST /likes/playlists/{playlist_id}`: Likes a playlist.
- `DELETE /likes/playlists/{playlist_id}`: Unlikes a playlist.
- `POST /likes/tracks/{track_id}`: Likes a track.
- `DELETE /likes/tracks/{track_id}`: Unlikes a track.
- `GET /me`: Returns the authenticated user’s information.
- `GET /me/activities`: Returns the authenticated user's activities.
- `GET /me/activities/all/own`: Recent the authenticated user's activities.
- `GET /me/activities/tracks`: Returns the authenticated user's recent track related activities.
- `GET /me/connections`: Returns a list of the authenticated user's connected social accounts.
- `GET /me/connections/{connection_id}`: Returns the authenticated user's connected social account.
- `GET /me/favorites/ids`: Returns user’s favorites ids. (use /me/likes/tracks instead to fetch the authenticated user's likes)
- `GET /me/followers`: Returns a list of users who are following the authenticated user.
- `GET /me/followers/{follower_id}`: Returns a user who is following the authenticated user. (use /users/{userid} instead, to fetch the…
- `GET /me/followings`: Returns a list of users who are followed by the authenticated user.
- `GET /me/followings/tracks`: Returns a list of recent tracks from users followed by the authenticated user.
- `GET /me/followings/{user_id}`: Returns a user who is followed by the authenticated user. (use /users/{userid} instead, to fetch…
- `PUT /me/followings/{user_id}`: Follows a user.
- `DELETE /me/followings/{user_id}`: Deletes a user who is followed by the authenticated user.
- `GET /me/likes/tracks`: Returns a list of favorited or liked tracks of the authenticated user.
- `GET /me/playlists`: Returns user’s playlists (sets).
- `GET /me/playlists/{playlist_id}`: Returns playlist. (use /playlists/{playlistid} instead, to fetch the playlist details)
- `GET /me/tracks`: Returns a list of user's tracks.
- `GET /me/tracks/{track_id}`: Returns a specified track. (use /tracks/{trackid} instead, to fetch the track details)
- `POST /oauth2/token`: This endpoint accepts POST requests and is used to provision access tokens once a user has…

## Verify

Run `bun test` inside `packages/apisguru-apis-soundcloud.com-1.0.0-openapi/`.
