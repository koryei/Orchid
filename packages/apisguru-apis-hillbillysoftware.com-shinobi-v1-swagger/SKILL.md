---
name: apisguru-apis-hillbillysoftware-com-shinobi-v1-swagger
description: Call the shinobiapi API (version v1, 58 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-hillbillysoftware.com-shinobi-v1-swagger. Use when a task mentions shinobiapi or operations such as ActorGet, AddActorPost, AddTVShowPost.
---

# shinobiapi

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the shinobiapi API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-hillbillysoftware.com-shinobi-v1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-hillbillysoftware.com-shinobi-v1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.hillbillysoftware.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 58 shown)

- `ActorGet` — `GET /Actors/Search/{accesstoken}/{Query}`: Returns data on queried actor/actress. Result set limited to 5 records
- `AddActorPost` — `POST /AddActor`: Add new actor or actress to database
- `AddTVShowPost` — `POST /AddTVShow`: Add new show to database
- `AliasesByIDGet` — `GET /Aliases/ByID/{AccessToken}/{imdbID}`: Get known aliases for Movies or Television shows from passed imdbID
- `AliasesGet` — `GET /Aliases/ByName/{AccessToken}/{Title}`: Get known aliases for Movies or Television shows
- `AwardsbyWinnerGet` — `GET /Awards/ByWinner/{AccessToken}/{Nominee}`: Gets all awards by nominiee
- `awardsGet` — `GET /Awards/ByYear/{Year}`: Gets all awards for requested year
- `ScheduleByDateGet` — `GET /Calendar/ByDate/{AccessToken}/{Date}/{Country}`: Gets TV Schedule for selected data
- `CalendarCountriesGet` — `GET /Calendar/Countries/{AccessToken}`: Returns list of available countries in calendar database
- `CalendarNetworksGet` — `GET /Calendar/Networks/{AccessToken}`: Gets a list of available networks
- `CalendarShowSeasonsGet` — `GET /Calendar/Seasons/{AccessToken}/{Name}`: Returns list of seasons available in the calendar for show
- `CalendarbyShownameSeasonGet` — `GET /Calendar/Show/Season/{AccessToken}/{Name}/{Season}`: Get Calendar by showname and season
- `CalendarByShowNameGet` — `GET /Calendar/Show/{AccessToken}/{Name}/{Year}`: Will return show schedule for queried showname and year
- `CalendarTodayGet` — `GET /Calendar/Today/{AccessToken}`: Will return show schedule for today for all countries in database
- `ActorInShowsGet` — `GET /Cast/ActorBySearch/{AccessToken}/{Actor}`: Returns all shows queried actor/actress is or has been in
- `CastByActorGet` — `GET /Cast/ByActor/{AccessToken}/{Actor}`: Returns list of show actor is appearing in
- `ActorsInTVShowGet` — `GET /Cast/ByTVShow/{accesstoken}/{ShowName}`: Returns all actors in queried tvshow
- `CrewByIDGet` — `GET /Crew/ByID/{AccessToken}/{ID}`: Get crew list by ID
- `CrewByPersonGet` — `GET /Crew/ByPerson/{AccessToken}/{PersonName}`: Gets list of productions searched person is/was involved in.
- `CrewbyShownameGet` — `GET /Crew/ByShowName/{AccessToken}/{ShowName}`: Get crew list by showname
- `CrewGet` — `GET /Crew/Search/{AccessToken}/{Phrase}`: Returns crew for queried show.
- `EpisodesByIDGet` — `GET /Episodes/ByID/{AccessToken}/{ID}`: Gets all episodes for selected ID
- `EpisodesBySeasonGet` — `GET /Episodes/BySeason/{AccessToken}/{ID}/{Season}`: Gets list of episodes for specified imdbID and Season number
- `EpisodesGet` — `GET /Episodes/ByShowName/{AccessToken}/{Showname}`: Gets all episodes for selected show
- `EpisodesLastAvailableSeasonbyNameGet` — `GET /Episodes/LatestSeason/Show/{AccessToken}/{Name}`: Gets latest season number based on show name

## Verify

Run `bun test` inside `packages/apisguru-apis-hillbillysoftware.com-shinobi-v1-swagger/`.
