---
name: apisguru-apis-musixmatch-com-1-1-0-swagger
description: Call the Musixmatch API API (version 1.1.0, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-musixmatch.com-1.1.0-swagger. Use when a task mentions Musixmatch API or operations such as GET /album.get, GET /album.tracks.get, GET /artist.albums.get.
---

# Musixmatch API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Musixmatch API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-musixmatch.com-1.1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-musixmatch.com-1.1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.musixmatch.com/ws/1.1`.
4. Authentication: API key (`key`).

## Operations (16)

- `GET /album.get`
- `GET /album.tracks.get`
- `GET /artist.albums.get`
- `GET /artist.get`
- `GET /artist.related.get`
- `GET /artist.search`
- `GET /chart.artists.get`
- `GET /chart.tracks.get`
- `GET /matcher.lyrics.get`
- `GET /matcher.subtitle.get`
- `GET /matcher.track.get`
- `GET /track.get`
- `GET /track.lyrics.get`
- `GET /track.search`
- `GET /track.snippet.get`
- `GET /track.subtitle.get`

## Verify

Run `bun test` inside `packages/apisguru-apis-musixmatch.com-1.1.0-swagger/`.
