---
name: apisguru-apis-bbci-co-uk-1-0-openapi
description: Call the BBC iPlayer Business Layer API (version 1.0, 30 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-bbci.co.uk-1.0-openapi. Use when a task mentions BBC iPlayer Business Layer or operations such as GetProgrammes AtoZ search, GetCategories, GetSub-categories.
---

# BBC iPlayer Business Layer

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BBC iPlayer Business Layer API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-bbci.co.uk-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-bbci.co.uk-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://ibl.api.bbci.co.uk/ibl/v1`.
4. Authentication: API key (`apikey`), HTTP Basic (`basic`).

## Operations (25 of 30 shown)

- `GetProgrammes AtoZ search` — `GET /atoz/{letter}/programmes`: Programmes by initial title character
- `GetCategories` — `GET /categories`: Get categories
- `GetSub-categories` — `GET /categories/{category}`: Get sub-categories
- `GetEpisodes by category` — `GET /categories/{category}/episodes`: List all the episodes for a category.
- `GetHighlights by category` — `GET /categories/{category}/highlights`: List the highlights for a category.
- `GetProgrammes by category` — `GET /categories/{category}/programmes`: List all the programmes for a category.
- `GetChannels` — `GET /channels`: List all the channels.
- `GetBroadcasts by channel` — `GET /channels/{channel}/broadcasts`: Get broadcasts by channel
- `GetHighlights by channel` — `GET /channels/{channel}/highlights`: List the highlights for a channel.
- `GetProgrammes by channel` — `GET /channels/{channel}/programmes`: Get programmes by channel
- `GetSchedule by channel` — `GET /channels/{channel}/schedule/{date}`: Get schedule by channel
- `GetClips` — `GET /clips/{pid}`: Get Clips
- `GetProgramme by PID` — `GET /episodes/{pid}`: Episode for a given pid.
- `GetOnwardJourney` — `GET /episodes/{pid}/next`: Get Onward Journey
- `getPostRolls` — `GET /episodes/{pid}/postrolls`: Get Follow-ups (post-rolls)
- `GetTrailers (pre-rolls)` — `GET /episodes/{pid}/prerolls`: Get Trailers (pre-rolls)
- `GetProgramme recommendations` — `GET /episodes/{pid}/recommendations`: Get programme recommendations
- `GetProgrammes popular` — `GET /groups/popular/episodes`: Get programmes popular
- `GetEpisodes by group` — `GET /groups/{pid}/episodes`: Get episodes by group, brand or series
- `GetProgramme highlights` — `GET /home/highlights`: Get programme highlights
- `GetProgrammes by parent PID` — `GET /programmes/{pid}`: Programme for a given pid.
- `GetEpisodes by parent PID` — `GET /programmes/{pid}/episodes`: Child episodes for a given programme pid.
- `GetRegions` — `GET /regions`: List all regions
- `GetSchema` — `GET /schema/ibl.json`: Get schema
- `Search` — `GET /search`: Search

## Verify

Run `bun test` inside `packages/apisguru-apis-bbci.co.uk-1.0-openapi/`.
