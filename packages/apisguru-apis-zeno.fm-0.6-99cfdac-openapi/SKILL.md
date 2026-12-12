---
name: apisguru-apis-zeno-fm-0-6-99cfdac-openapi
description: Call the Aggregators API Service API (version 0.6-99cfdac, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-zeno.fm-0.6-99cfdac-openapi. Use when a task mentions Aggregators API Service or operations such as getPodcastCategories, getPodcastCountries, createPodcast.
---

# Aggregators API Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Aggregators API Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-zeno.fm-0.6-99cfdac-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-zeno.fm-0.6-99cfdac-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.zeno.fm`.
4. Authentication: API key (`APIKey`).

## Operations (18)

- `getPodcastCategories` — `GET /api/v2/podcasts/categories`: Get the list of Categories that can be used to filter podcasts in the search podcasts request
- `getPodcastCountries` — `GET /api/v2/podcasts/countries`: Get the list of Countries that can be used to filter podcasts in the search podcasts request
- `createPodcast` — `POST /api/v2/podcasts/create`: Create podcast
- `getPodcastLanguages` — `GET /api/v2/podcasts/languages`: Get the list of Languages that can be used to filter podcasts in the search podcasts request
- `searchPodcasts` — `POST /api/v2/podcasts/search`: Search podcasts
- `getPodcast` — `GET /api/v2/podcasts/{podcastKey}`: Get podcast
- `updatePodcast` — `PUT /api/v2/podcasts/{podcastKey}`: Update podcast
- `deletePodcast` — `DELETE /api/v2/podcasts/{podcastKey}`: Delete podcast
- `getPodcastEpisodes` — `GET /api/v2/podcasts/{podcastKey}/episodes`: Get podcast episodes
- `createPodcastEpisode` — `POST /api/v2/podcasts/{podcastKey}/episodes/create`: Create podcast episode
- `getPodcastEpisode` — `GET /api/v2/podcasts/{podcastKey}/episodes/{episodeKey}`: Get podcast episode
- `updatePodcastEpisode` — `PUT /api/v2/podcasts/{podcastKey}/episodes/{episodeKey}`: Update podcast episode
- `deletePodcast1` — `DELETE /api/v2/podcasts/{podcastKey}/episodes/{episodeKey}`: Delete podcast episode
- `getStationCountries` — `GET /api/v2/stations/countries`: Get the list of Countries that can be used to filter stations in the search stations request
- `getStationGenres` — `GET /api/v2/stations/genres`: Get the list of Genres that can be used to filter stations in the search stations request
- `getStationLanguages` — `GET /api/v2/stations/languages`: Get the list of Languages that can be used to filter stations in the search stations request
- `getPartnerAggregatorStations` — `GET /api/v2/stations/list`: List stations
- `searchStations` — `POST /api/v2/stations/search`: Search stations

## Verify

Run `bun test` inside `packages/apisguru-apis-zeno.fm-0.6-99cfdac-openapi/`.
