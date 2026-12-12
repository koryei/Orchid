---
name: apisguru-apis-spotify-com-sonallux-2023-2-27-openapi
description: Call the Spotify Web API with fixes and improvements from sonallux API (version 2023.2.27, 89 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-spotify.com-sonallux-2023.2.27-openapi. Use when a task mentions Spotify Web API with fixes and improvements from sonallux or operations such as get-multiple-albums, get-an-album, get-an-albums-tracks.
---

# Spotify Web API with fixes and improvements from sonallux

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Spotify Web API with fixes and improvements from sonallux API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-spotify.com-sonallux-2023.2.27-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-spotify.com-sonallux-2023.2.27-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.spotify.com/v1`.
4. Authentication: OAuth 2.0 (`oauth20`).

## Operations (25 of 89 shown)

- `get-multiple-albums` — `GET /albums`: Get Several Albums
- `get-an-album` — `GET /albums/{id}`: Get Album
- `get-an-albums-tracks` — `GET /albums/{id}/tracks`: Get Album Tracks
- `get-multiple-artists` — `GET /artists`: Get Several Artists
- `get-an-artist` — `GET /artists/{id}`: Get Artist
- `get-an-artists-albums` — `GET /artists/{id}/albums`: Get Artist's Albums
- `get-an-artists-related-artists` — `GET /artists/{id}/related-artists`: Get Artist's Related Artists
- `get-an-artists-top-tracks` — `GET /artists/{id}/top-tracks`: Get Artist's Top Tracks
- `get-audio-analysis` — `GET /audio-analysis/{id}`: Get Track's Audio Analysis
- `get-several-audio-features` — `GET /audio-features`: Get Tracks' Audio Features
- `get-audio-features` — `GET /audio-features/{id}`: Get Track's Audio Features
- `get-multiple-audiobooks` — `GET /audiobooks`: Get Several Audiobooks
- `get-an-audiobook` — `GET /audiobooks/{id}`: Get an Audiobook
- `get-audiobook-chapters` — `GET /audiobooks/{id}/chapters`: Get Audiobook Chapters
- `get-categories` — `GET /browse/categories`: Get Several Browse Categories
- `get-a-category` — `GET /browse/categories/{category_id}`: Get Single Browse Category
- `get-a-categories-playlists` — `GET /browse/categories/{category_id}/playlists`: Get Category's Playlists
- `get-featured-playlists` — `GET /browse/featured-playlists`: Get Featured Playlists
- `get-new-releases` — `GET /browse/new-releases`: Get New Releases
- `get-several-chapters` — `GET /chapters`: Get Several Chapters
- `get-a-chapter` — `GET /chapters/{id}`: Get a Chapter
- `get-multiple-episodes` — `GET /episodes`: Get Several Episodes
- `get-an-episode` — `GET /episodes/{id}`: Get Episode
- `get-available-markets` — `GET /markets`: Get Available Markets
- `get-current-users-profile` — `GET /me`: Get Current User's Profile

## Verify

Run `bun test` inside `packages/apisguru-apis-spotify.com-sonallux-2023.2.27-openapi/`.
