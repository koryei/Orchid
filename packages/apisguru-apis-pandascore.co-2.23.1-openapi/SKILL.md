---
name: apisguru-apis-pandascore-co-2-23-1-openapi
description: Call the PandaScore REST API for All Videogames API (version 2.23.1, 56 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-pandascore.co-2.23.1-openapi. Use when a task mentions PandaScore REST API for All Videogames or operations such as getadditions, getchanges, getdeletions.
---

# PandaScore REST API for All Videogames

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PandaScore REST API for All Videogames API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-pandascore.co-2.23.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-pandascore.co-2.23.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.pandascore.co/`.
4. Authentication: HTTP Bearer (`BearerToken`), API key (`QueryToken`).

## Operations (25 of 56 shown)

- `getadditions` — `GET /additions`: List additions
- `getchanges` — `GET /changes`: List changes
- `getdeletions` — `GET /deletions`: List deletions
- `getincidents` — `GET /incidents`: List changes, additions and deletions
- `getleagues` — `GET /leagues`: List leagues
- `getleaguesleagueIdOrSlug` — `GET /leagues/{league_id_or_slug}`: Get a league
- `getleaguesleagueIdOrSlugmatches` — `GET /leagues/{league_id_or_slug}/matches`: Get matches for a league
- `getleaguesleagueIdOrSlugmatchespast` — `GET /leagues/{league_id_or_slug}/matches/past`: Get past matches for league
- `getleaguesleagueIdOrSlugmatchesrunning` — `GET /leagues/{league_id_or_slug}/matches/running`: Get running matches for league
- `getleaguesleagueIdOrSlugmatchesupcoming` — `GET /leagues/{league_id_or_slug}/matches/upcoming`: Get upcoming matches for league
- `getleaguesleagueIdOrSlugseries` — `GET /leagues/{league_id_or_slug}/series`: List series of a league
- `getleaguesleagueIdOrSlugtournaments` — `GET /leagues/{league_id_or_slug}/tournaments`: Get tournaments for a league
- `getlives` — `GET /lives`: List lives matches
- `getmatches` — `GET /matches`: List matches
- `getmatchespast` — `GET /matches/past`: Get past matches
- `getmatchesrunning` — `GET /matches/running`: Get running matches
- `getmatchesupcoming` — `GET /matches/upcoming`: Get upcoming matches
- `getmatchesmatchIdOrSlug` — `GET /matches/{match_id_or_slug}`: Get a match
- `getmatchesmatchIdOrSlugopponents` — `GET /matches/{match_id_or_slug}/opponents`: Get match's opponents
- `getplayers` — `GET /players`: List players
- `getplayersplayerIdOrSlug` — `GET /players/{player_id_or_slug}`: Get a player
- `getplayersplayerIdOrSlugmatches` — `GET /players/{player_id_or_slug}/matches`: Get matches for a player
- `getseries` — `GET /series`: List series
- `getseriespast` — `GET /series/past`: Get past series
- `getseriesrunning` — `GET /series/running`: Get running series

## Verify

Run `bun test` inside `packages/apisguru-apis-pandascore.co-2.23.1-openapi/`.
