---
name: apisguru-apis-channel4-com-1-0-0-swagger
description: Call the Channel 4 API API (version 1.0.0, 68 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-channel4.com-1.0.0-swagger. Use when a task mentions Channel 4 API or operations such as 4oDBrowsebyDateFeed, 4oDMostPopularEpisodesFeed, 4oDClipsCatchUpFeed.
---

# Channel 4 API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Channel 4 API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-channel4.com-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-channel4.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://channel4.com/pmlsd`.
4. Authentication: API key (`apikey`).

## Operations (25 of 68 shown)

- `4oDBrowsebyDateFeed` — `GET /4od/episode-list/date/{yyyy}/{mm}/{dd}.atom`: 4oD Browse by Date Feed
- `4oDMostPopularEpisodesFeed` — `GET /4od/episode-list/popular.atom`: 4oD Most Popular Episodes Feed
- `4oDClipsCatchUpFeed` — `GET /4od/recently-added/videos.atom`: 4oD Clips Catch Up Feed
- `AtoZLandingFeed` — `GET /atoz.atom`: A to Z Landing Feed
- `AtoZLetterFeed` — `GET /atoz/{start_letter}.atom`: A to Z Letter Feed
- `AtoZLetterFeed(2)` — `GET /atoz/{start_letter}/page-{pageno}.atom`: A to Z Letter Feed(2)
- `4oDTitleAllBrandsFeed` — `GET /brands/4od.atom`: 4oD Title All Brands Feed
- `4oDTitleAllBrandsFeed(2)` — `GET /brands/4od/page-{pageno}.atom`: 4oD Title All Brands Feed(2)
- `4oDPopularAllBrandsFeed` — `GET /brands/4od/popular.atom`: 4oD Popular All Brands Feed
- `4oDPopularAllBrandsFeed(2)` — `GET /brands/4od/popular/page-{pageno}.atom`: 4oD Popular All Brands Feed(2)
- `PopularBrandsFeed` — `GET /brands/popular.atom`: Popular Brands Feed
- `PopularBrandsFeed(2)` — `GET /brands/popular/page-{pageno}.atom`: Popular Brands Feed(2)
- `CategoriesLandingFeed` — `GET /categories.atom`: Categories Landing Feed
- `AllProgrammesbyTXDate` — `GET /categories/{category}.atom`: All Programmes by TX Date
- `4oDProgrammesbyTXDate` — `GET /categories/{category}/4od.atom`: 4oD Programmes by TX Date
- `4oDProgrammesbyTXDate(4)` — `GET /categories/{category}/4od/page-{pageno}.atom`: 4oD Programmes by TX Date(4)
- `MostPopularBrandsFeed` — `GET /categories/{category}/4od/popular.atom`: Most Popular Brands Feed
- `MostPopularBrandsFeed(5)` — `GET /categories/{category}/4od/popular/page-{pageno}.atom`: Most Popular Brands Feed(5)
- `4oDProgrammesbyTitle` — `GET /categories/{category}/4od/title.atom`: 4oD Programmes by Title
- `4oDProgrammesbyTitle(4)` — `GET /categories/{category}/4od/title/page-{pageno}.atom`: 4oD Programmes by Title(4)
- `AllProgrammesbyTXDate(2)` — `GET /categories/{category}/channel/{channel}.atom`: All Programmes by TX Date(2)
- `4oDProgrammesbyTXDate(2)` — `GET /categories/{category}/channel/{channel}/4od.atom`: 4oD Programmes by TX Date(2)
- `4oDProgrammesbyTXDate(5)` — `GET /categories/{category}/channel/{channel}/4od/page-{pageno}.atom`: 4oD Programmes by TX Date(5)
- `MostPopularBrandsFeed(3)` — `GET /categories/{category}/channel/{channel}/4od/popular.atom`: Most Popular Brands Feed(3)
- `MostPopularBrandsFeed(7)` — `GET /categories/{category}/channel/{channel}/4od/popular/page-{pageno}.atom`: Most Popular Brands Feed(7)

## Verify

Run `bun test` inside `packages/apisguru-apis-channel4.com-1.0.0-swagger/`.
