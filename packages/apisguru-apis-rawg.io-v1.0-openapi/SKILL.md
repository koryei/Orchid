---
name: apisguru-apis-rawg-io-v1-0-openapi
description: Call the RAWG Video Games Database API API (version v1.0, 30 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-rawg.io-v1.0-openapi. Use when a task mentions RAWG Video Games Database API or operations such as creator-roleslist, creatorslist, creatorsread.
---

# RAWG Video Games Database API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the RAWG Video Games Database API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-rawg.io-v1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-rawg.io-v1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.rawg.io/api`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 30 shown)

- `creator-roleslist` — `GET /creator-roles`: Get a list of creator positions (jobs).
- `creatorslist` — `GET /creators`: Get a list of game creators.
- `creatorsread` — `GET /creators/{id}`: Get details of the creator.
- `developerslist` — `GET /developers`: Get a list of game developers.
- `developersread` — `GET /developers/{id}`: Get details of the developer.
- `gameslist` — `GET /games`: Get a list of games.
- `gamesadditionslist` — `GET /games/{game_pk}/additions`: Get a list of DLC's for the game, GOTY and other editions, companion apps, etc.
- `gamesdevelopment-teamlist` — `GET /games/{game_pk}/development-team`: Get a list of individual creators that were part of the development team.
- `gamesgame-serieslist` — `GET /games/{game_pk}/game-series`: Get a list of games that are part of the same series.
- `gamesparent-gameslist` — `GET /games/{game_pk}/parent-games`: Get a list of parent games for DLC's and editions.
- `gamesscreenshotslist` — `GET /games/{game_pk}/screenshots`: Get screenshots for the game.
- `gamesstoreslist` — `GET /games/{game_pk}/stores`: Get links to the stores that sell the game.
- `gamesread` — `GET /games/{id}`: Get details of the game.
- `gamesachievementsread` — `GET /games/{id}/achievements`: Get a list of game achievements.
- `gamesmoviesread` — `GET /games/{id}/movies`: Get a list of game trailers.
- `gamesredditread` — `GET /games/{id}/reddit`: Get a list of most recent posts from the game's subreddit.
- `gamessuggestedread` — `GET /games/{id}/suggested`: Get a list of visually similar games, available only for business and enterprise API users.
- `gamestwitchread` — `GET /games/{id}/twitch`: Get streams on Twitch associated with the game, available only for business and enterprise API…
- `gamesyoutuberead` — `GET /games/{id}/youtube`: Get videos from YouTube associated with the game, available only for business and enterprise API…
- `genreslist` — `GET /genres`: Get a list of video game genres.
- `genresread` — `GET /genres/{id}`: Get details of the genre.
- `platformslist` — `GET /platforms`: Get a list of video game platforms.
- `platformslistsparentslist` — `GET /platforms/lists/parents`: Get a list of parent platforms.
- `platformsread` — `GET /platforms/{id}`: Get details of the platform.
- `publisherslist` — `GET /publishers`: Get a list of video game publishers.

## Verify

Run `bun test` inside `packages/apisguru-apis-rawg.io-v1.0-openapi/`.
