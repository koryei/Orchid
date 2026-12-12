---
name: apisguru-apis-thebluealliance-com-3-8-2-openapi
description: Call the The Blue Alliance API v3 API (version 3.8.2, 65 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-thebluealliance.com-3.8.2-openapi. Use when a task mentions The Blue Alliance API v3 or operations such as getDistrictEvents, getDistrictEventsKeys, getDistrictEventsSimple.
---

# The Blue Alliance API v3

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the The Blue Alliance API v3 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-thebluealliance.com-3.8.2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-thebluealliance.com-3.8.2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.thebluealliance.com/api/v3`.
4. Authentication: API key (`apiKey`).

## Operations (25 of 65 shown)

- `getDistrictEvents` — `GET /district/{district_key}/events`: Gets a list of events in the given district.
- `getDistrictEventsKeys` — `GET /district/{district_key}/events/keys`: Gets a list of event keys for events in the given district.
- `getDistrictEventsSimple` — `GET /district/{district_key}/events/simple`: Gets a short-form list of events in the given district.
- `getDistrictRankings` — `GET /district/{district_key}/rankings`: Gets a list of team district rankings for the given district.
- `getDistrictTeams` — `GET /district/{district_key}/teams`: Gets a list of Team objects that competed in events in the given district.
- `getDistrictTeamsKeys` — `GET /district/{district_key}/teams/keys`: Gets a list of Team objects that competed in events in the given district.
- `getDistrictTeamsSimple` — `GET /district/{district_key}/teams/simple`: Gets a short-form list of Team objects that competed in events in the given district.
- `getDistrictsByYear` — `GET /districts/{year}`: Gets a list of districts and their corresponding district key, for the given year.
- `getEvent` — `GET /event/{event_key}`: Gets an Event.
- `getEventAlliances` — `GET /event/{event_key}/alliances`: Gets a list of Elimination Alliances for the given Event.
- `getEventAwards` — `GET /event/{event_key}/awards`: Gets a list of awards from the given event.
- `getEventDistrictPoints` — `GET /event/{event_key}/district_points`: Gets a list of team rankings for the Event.
- `getEventInsights` — `GET /event/{event_key}/insights`: Gets a set of Event-specific insights for the given Event.
- `getEventMatches` — `GET /event/{event_key}/matches`: Gets a list of matches for the given event.
- `getEventMatchesKeys` — `GET /event/{event_key}/matches/keys`: Gets a list of match keys for the given event.
- `getEventMatchesSimple` — `GET /event/{event_key}/matches/simple`: Gets a short-form list of matches for the given event.
- `getEventMatchTimeseries` — `GET /event/{event_key}/matches/timeseries`: Gets an array of Match Keys for the given event key that have timeseries data.
- `getEventOPRs` — `GET /event/{event_key}/oprs`: Gets a set of Event OPRs (including OPR, DPR, and CCWM) for the given Event.
- `getEventPredictions` — `GET /event/{event_key}/predictions`: Gets information on TBA-generated predictions for the given Event.
- `getEventRankings` — `GET /event/{event_key}/rankings`: Gets a list of team rankings for the Event.
- `getEventSimple` — `GET /event/{event_key}/simple`: Gets a short-form Event.
- `getEventTeams` — `GET /event/{event_key}/teams`: Gets a list of Team objects that competed in the given event.
- `getEventTeamsKeys` — `GET /event/{event_key}/teams/keys`: Gets a list of Team keys that competed in the given event.
- `getEventTeamsSimple` — `GET /event/{event_key}/teams/simple`: Gets a short-form list of Team objects that competed in the given event.
- `getEventTeamsStatuses` — `GET /event/{event_key}/teams/statuses`: Gets a key-value list of the event statuses for teams competing at the given event.

## Verify

Run `bun test` inside `packages/apisguru-apis-thebluealliance.com-3.8.2-openapi/`.
