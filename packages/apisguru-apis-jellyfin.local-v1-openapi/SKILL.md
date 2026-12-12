---
name: apisguru-apis-jellyfin-local-v1-openapi
description: Call the Jellyfin API API (version v1, 408 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-jellyfin.local-v1-openapi. Use when a task mentions Jellyfin API or operations such as GetInstantMixFromAlbum, GetSimilarAlbums, GetArtists.
---

# Jellyfin API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Jellyfin API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-jellyfin.local-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-jellyfin.local-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://jellyfin.local`.
4. Authentication: API key (`CustomAuthentication`).

## Operations (25 of 408 shown)

- `GetInstantMixFromAlbum` — `GET /Albums/{id}/InstantMix`: Creates an instant playlist based on a given song.
- `GetSimilarAlbums` — `GET /Albums/{itemId}/Similar`: Gets similar items.
- `GetArtists` — `GET /Artists`: Gets all artists from a given item, folder, or the entire library.
- `GetAlbumArtists` — `GET /Artists/AlbumArtists`: Gets all album artists from a given item, folder, or the entire library.
- `GetInstantMixFromArtists` — `GET /Artists/{id}/InstantMix`: Creates an instant playlist based on a given song.
- `GetSimilarArtists` — `GET /Artists/{itemId}/Similar`: Gets similar items.
- `GetArtistByName` — `GET /Artists/{name}`: Gets an artist by name.
- `GetArtistImage` — `GET /Artists/{name}/Images/{imageType}/{imageIndex}`: Get artist image by name.
- `HeadArtistImage` — `HEAD /Artists/{name}/Images/{imageType}/{imageIndex}`: Get artist image by name.
- `GetHlsAudioSegmentLegacyAac` — `GET /Audio/{itemId}/hls/{segmentId}/stream.aac`: Gets the specified audio segment for an audio item.
- `GetHlsAudioSegmentLegacyMp3` — `GET /Audio/{itemId}/hls/{segmentId}/stream.mp3`: Gets the specified audio segment for an audio item.
- `GetHlsAudioSegment` — `GET /Audio/{itemId}/hls1/{playlistId}/{segmentId}.{container}`: Gets a video stream using HTTP live streaming.
- `GetVariantHlsAudioPlaylist` — `GET /Audio/{itemId}/main.m3u8`: Gets an audio stream using HTTP live streaming.
- `GetMasterHlsAudioPlaylist` — `GET /Audio/{itemId}/master.m3u8`: Gets an audio hls playlist stream.
- `HeadMasterHlsAudioPlaylist` — `HEAD /Audio/{itemId}/master.m3u8`: Gets an audio hls playlist stream.
- `GetAudioStream` — `GET /Audio/{itemId}/stream`: Gets an audio stream.
- `HeadAudioStream` — `HEAD /Audio/{itemId}/stream`: Gets an audio stream.
- `GetAudioStreamByContainer` — `GET /Audio/{itemId}/stream.{container}`: Gets an audio stream.
- `HeadAudioStreamByContainer` — `HEAD /Audio/{itemId}/stream.{container}`: Gets an audio stream.
- `GetUniversalAudioStream` — `GET /Audio/{itemId}/universal`: Gets an audio stream.
- `HeadUniversalAudioStream` — `HEAD /Audio/{itemId}/universal`: Gets an audio stream.
- `GetKeys` — `GET /Auth/Keys`: Get all keys.
- `CreateKey` — `POST /Auth/Keys`: Create a new api key.
- `RevokeKey` — `DELETE /Auth/Keys/{key}`: Remove an api key.
- `GetPasswordResetProviders` — `GET /Auth/PasswordResetProviders`: Get all password reset providers.

## Verify

Run `bun test` inside `packages/apisguru-apis-jellyfin.local-v1-openapi/`.
