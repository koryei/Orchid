---
name: apisguru-apis-whapi-com-sportsdata-2-swagger
description: Call the SportsData API API (version 2, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-whapi.com-sportsdata-2-swagger. Use when a task mentions SportsData API or operations such as getCompetitionsForClass, getEventsForClass, getCompetition.
---

# SportsData API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SportsData API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-whapi.com-sportsdata-2-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-whapi.com-sportsdata-2-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://sandbox.whapi.com/v2/sportsdata`.
4. Authentication: none declared in the OpenAPI document.

## Operations (15)

- `getCompetitionsForClass` — `GET /classes/{classId}/competitions/`: Retrieves a list of competitions for a given class id.
- `getEventsForClass` — `GET /classes/{classId}/events/`: Retrieves a list of events for a given class id.
- `getCompetition` — `GET /competitions/{competitionId}`: Retrieves a specific competition
- `getEventsForCompetition` — `GET /competitions/{competitionId}/events/`: Retrieves a list of events for a given competition id.
- `getMarketGroupsForCompetition` — `GET /competitions/{competitionId}/marketgroups/`: Retrieves a list of market groups for a given competition id
- `getMarketsByGroupId` — `GET /competitions/{competitionId}/marketsByGroupid`: Retrieves a list of events/markets/selections where markets within said event match selected…
- `getEvents` — `GET /events/`: Retrieves a list of events for the provided IDs.
- `getEvent` — `GET /events/{eventId}`: Retrieves a single event by ID.
- `getEventCompetitors` — `GET /events/{eventId}/competitors`: Retrieves competitors for a single event by ID.
- `getMarkets` — `GET /events/{eventId}/markets/`: Gets one or more specific markets
- `getSelections` — `GET /events/{eventId}/markets/{marketId}/selections/`: Gets one or more selections for a market
- `getSports` — `GET /sports/`: Gets a list of all sports
- `getClassesForSport` — `GET /sports/{sportId}/classes/`: Retrieves a list of classes for a given sport id.
- `getCompetitionsForSport` — `GET /sports/{sportId}/competitions/`: Retrieves a list of competitions for a given sport id.
- `getTopBets` — `GET /topbets/`: Retrieves a weighted list of Selections.

## Verify

Run `bun test` inside `packages/apisguru-apis-whapi.com-sportsdata-2-swagger/`.
