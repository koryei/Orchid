---
name: apisguru-apis-bbc-co-uk-1-0-0-swagger
description: Call the Radio & Music Services API (version 1.0.0, 75 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-bbc.co.uk-1.0.0-swagger. Use when a task mentions Radio & Music Services or operations such as GET /broadcasts, GET /broadcasts/latest, getBroadcastByPid.
---

# Radio & Music Services

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Radio & Music Services API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-bbc.co.uk-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-bbc.co.uk-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://rms.api.bbc.co.uk`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 75 shown)

- `GET /broadcasts`: Broadcasts
- `GET /broadcasts/latest`: Latest Broadcasts
- `getBroadcastByPid` — `GET /broadcasts/{pid}`: Broadcasts by PID
- `GET /categories`: List of categories
- `GET /categories/{id}`: Category by ID
- `getCollectionMembers` — `GET /collections/{pid}/members`: Collection Members
- `getExperienceHomepage` — `GET /experience/homepage`: Homepage Experience
- `getMusicPopularArtists` — `GET /music/popular/artists`: Popular Artists
- `getMusicPopularArtistById` — `GET /music/popular/artists/{id}`: Single Artist Popularity
- `getMusicPopularPlaylists` — `GET /music/popular/playlists`: Popular Playlists
- `getMusicPopularPlaylistById` — `GET /music/popular/playlists/{id}`: Single Playlist Popularity
- `getMusicPopularTracks` — `GET /music/popular/tracks`: Popular Tracks
- `getMusicPopularTrackById` — `GET /music/popular/tracks/{id}`: Single Track Popularity
- `GET /my/categories/follows`: List of followed categories
- `POST /my/categories/follows`: Follow category
- `DELETE /my/categories/follows`: Unfollow category
- `getMusicExport` — `GET /my/music/export`: Music Exports
- `getMusicExportJobs` — `GET /my/music/exports/jobs`: Music Export Jobs
- `postMusicExportJob` — `POST /my/music/exports/jobs`: Music Export Jobs
- `getMusicExportTracks` — `GET /my/music/exports/tracks`: Music Export Tracks
- `getPersonalisedMusicFavourites` — `GET /my/music/favourites`: Favourite Tracks or Clips
- `putPersonalisedMusicFavouritesBatch` — `PUT /my/music/favourites`: Favourite Tracks or Clips
- `postPersonalisedMusicFavouritesBatch` — `POST /my/music/favourites`: Favourite Tracks or Clips
- `getPersonalisedMusicFavouritesByType` — `GET /my/music/favourites/{type}`: Favourite Tracks or Clips by Type
- `getPersonalisedMusicFavouritesByTypeById` — `GET /my/music/favourites/{type}/{id}`: Favourite Track or Clip

## Verify

Run `bun test` inside `packages/apisguru-apis-bbc.co.uk-1.0.0-swagger/`.
