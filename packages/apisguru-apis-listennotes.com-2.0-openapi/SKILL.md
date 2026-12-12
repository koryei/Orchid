---
name: apisguru-apis-listennotes-com-2-0-openapi
description: Call the Listen API: Podcast Search, Directory, and Insights API API (version 2.0, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-listennotes.com-2.0-openapi. Use when a task mentions Listen API: Podcast Search, Directory, and Insights API or operations such as getBestPodcasts, getCuratedPodcasts, getCuratedPodcastById.
---

# Listen API: Podcast Search, Directory, and Insights API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Listen API: Podcast Search, Directory, and Insights API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-listennotes.com-2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-listennotes.com-2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://listen-api.listennotes.com/api/v2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (24)

- `getBestPodcasts` — `GET /best_podcasts`: Fetch a list of best podcasts by genre
- `getCuratedPodcasts` — `GET /curated_podcasts`: Fetch curated lists of podcasts
- `getCuratedPodcastById` — `GET /curated_podcasts/{id}`: Fetch a curated list of podcasts by id
- `getEpisodesInBatch` — `POST /episodes`: Batch fetch basic meta data for episodes
- `getEpisodeById` — `GET /episodes/{id}`: Fetch detailed meta data for an episode by id
- `getEpisodeRecommendations` — `GET /episodes/{id}/recommendations`: Fetch recommendations for an episode
- `getGenres` — `GET /genres`: Fetch a list of podcast genres
- `justListen` — `GET /just_listen`: Fetch a random podcast episode
- `getLanguages` — `GET /languages`: Fetch a list of supported languages for podcasts
- `getPlaylists` — `GET /playlists`: Fetch a list of your playlists.
- `getPlaylistById` — `GET /playlists/{id}`: Fetch a playlist's info and items (i.e., episodes or podcasts).
- `getPodcastsInBatch` — `POST /podcasts`: Batch fetch basic meta data for podcasts
- `getPodcastsByDomainName` — `GET /podcasts/domains/{domain_name}`: Fetch podcasts by a publisher's domain name
- `submitPodcast` — `POST /podcasts/submit`: Submit a podcast to Listen Notes database
- `getPodcastById` — `GET /podcasts/{id}`: Fetch detailed meta data and episodes for a podcast by id
- `deletePodcastById` — `DELETE /podcasts/{id}`: Request to delete a podcast
- `getPodcastAudience` — `GET /podcasts/{id}/audience`: Fetch audience demographics for a podcast
- `getPodcastRecommendations` — `GET /podcasts/{id}/recommendations`: Fetch recommendations for a podcast
- `getRegions` — `GET /regions`: Fetch a list of supported countries/regions for best podcasts
- `getRelatedSearches` — `GET /related_searches`: Fetch related search terms
- `search` — `GET /search`: Full-text search
- `spellcheck` — `GET /spellcheck`: Spell check on a search term
- `getTrendingSearches` — `GET /trending_searches`: Fetch trending search terms
- `typeahead` — `GET /typeahead`: Typeahead search

## Verify

Run `bun test` inside `packages/apisguru-apis-listennotes.com-2.0-openapi/`.
