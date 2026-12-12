---
name: apisguru-apis-rottentomatoes-com-1-0-swagger
description: Call the Rotten Tomatoes API (version 1.0, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-rottentomatoes.com-1.0-swagger. Use when a task mentions Rotten Tomatoes or operations such as ListsDirectoryTopLevelLists, DVDListsDirectoryTopLevelLists, CurrentReleaseDVDsDVDLists.
---

# Rotten Tomatoes

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Rotten Tomatoes API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-rottentomatoes.com-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-rottentomatoes.com-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.rottentomatoes.com/api/public/v1.0`.
4. Authentication: API key (`key`).

## Operations (18)

- `ListsDirectoryTopLevelLists` — `GET /lists.json`
- `DVDListsDirectoryTopLevelLists` — `GET /lists/dvds.json`
- `CurrentReleaseDVDsDVDLists` — `GET /lists/dvds/current_releases.json`
- `NewReleaseDVDsDVDLists` — `GET /lists/dvds/new_releases.json`
- `TopRentalsDVDLists` — `GET /lists/dvds/top_rentals.json`
- `UpcomingDVDsDVDLists` — `GET /lists/dvds/upcoming.json`
- `MovieListsDirectoryTopLevelLists` — `GET /lists/movies.json`
- `BoxOfficeMovieLists` — `GET /lists/movies/box_office.json`
- `InTheatersMovieLists` — `GET /lists/movies/in_theaters.json`
- `OpeningMoviesMovieLists` — `GET /lists/movies/opening.json`
- `UpcomingMoviesMovieLists` — `GET /lists/movies/upcoming.json`
- `MoviesAliasDetailedInfo` — `GET /movie_alias.json`
- `MoviesSearchSearch` — `GET /movies.json`
- `MoviesInfoDetailedInfo` — `GET /movies/{id}.json`
- `CastInfoDetailedInfo` — `GET /movies/{id}/cast.json`
- `MovieClipsDetailedInfo` — `GET /movies/{id}/clips.json`
- `MoviesReviewsDetailedInfo` — `GET /movies/{id}/reviews.json`
- `MoviesSimilarDetailedInfo` — `GET /movies/{id}/similar.json`

## Verify

Run `bun test` inside `packages/apisguru-apis-rottentomatoes.com-1.0-swagger/`.
