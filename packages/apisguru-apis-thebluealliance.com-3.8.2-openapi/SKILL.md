---
name: apisguru-apis-thebluealliance-com-3-8-2-openapi
description: Call the The Blue Alliance API v3 API (version 3.8.2, 65 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-thebluealliance.com-3.8.2-openapi. Use when a task mentions The Blue Alliance API v3 or operations such as getDistrictEvents, getDistrictEventsKeys, getDistrictEventsSimple.
---

# The Blue Alliance API v3

## When to use this

Use it when you need to talk to the The Blue Alliance API v3 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

The API covers FIRST Robotics Competition teams, events, matches and districts. Reach for this package when a request sounds like one of these:

- "Look up team `frc254`" or "who is team 254?" → `getTeam` (`GET /team/{team_key}`), `getTeamSimple` for the short form.
- "What awards has this team won?" → `getTeamAwards`, or `getTeamAwardsByYear` for one year.
- "Which events did this team attend in 2016?" → `getTeamEventsByYear`, `getTeamEventsByYearKeys` for just the keys.
- "Show the matches for this team at this event" → `getTeamEventMatches`, `getTeamEventMatchesSimple`, `getTeamEventMatchesKeys`.
- "How did this team place at this event?" → `getTeamEventStatus`.
- "What events happened in a year?" → `getEventsByYear`, `getEventsByYearSimple`, `getEventsByYearKeys`.
- "Give me the details of event `2016nytr`" → `getEvent`, `getEventSimple`.
- "Rankings, alliances, awards or predictions for an event" → `getEventRankings`, `getEventAlliances`, `getEventAwards`, `getEventPredictions`, `getEventOPRs`.
- "Match `2016nytr_qm1`" → `getMatch`, `getMatchSimple`, `getMatchTimeseries`, `getMatchZebra`.
- "District standings for `2016fim`" → `getDistrictRankings`, `getDistrictEvents`, `getDistrictTeams`.
- "Is the TBA data feed healthy?" → `getStatus`.
- "List teams, page by page" → `getTeams`, `getTeamsByYear` (the API pages in groups of 500).

Do not use it for unrelated web APIs, and do not use it when you already have the JSON and only need to parse it.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-thebluealliance.com-3.8.2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id). Create a client with `new TBAClient(options)` or `createClient(options)`.
2. MCP: the tools live in `packages/apisguru-apis-thebluealliance.com-3.8.2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema. Tool names are operation ids in snake case, for example `get_team`.
3. Base URL: `https://www.thebluealliance.com/api/v3`.
4. Authentication: API key in the `X-TBA-Auth-Key` header. Pass it as `apiKey` in the client options.
5. Path parameters come first: `client.getTeam("frc254")`, `client.getTeamAwardsByYear("frc254", 2016)`, `client.getTeamsByYear(2016, 0)`. An optional `RequestOptions` with `signal` or `ifNoneMatch` comes last.

## Operations (25 of 65 shown)

- `getDistrictEvents` — `GET /district/{district_key}/events`: Gets a list of events in the given district.
- `getDistrictEventsKeys` — `GET /district/{district_key}/events/keys`: Gets a list of event keys for events in the given district.
- `getDistrictEventsSimple` — `GET /district/{district_key}/events/simple`: Gets a short-form list of events in the given district.
- `getDistrictRankings` — `GET /district/{district_key}/rankings`: Gets a list of team district rankings for the given district.
- `getDistrictTeams` — `GET /district/{district_key}/teams`: Gets a list of Team objects that competed in events in the given district.
- `getDistrictTeamsKeys` — `GET /district/{district_key}/teams/keys`: Gets a list of team keys for teams that competed in events in the given district.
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
- `getEventMatchTimeseries` — `GET /event/{event_key}/matches/timeseries`: Gets the match keys of the given event that have timeseries data.
- `getEventOPRs` — `GET /event/{event_key}/oprs`: Gets a set of Event OPRs (including OPR, DPR, and CCWM) for the given Event.
- `getEventPredictions` — `GET /event/{event_key}/predictions`: Gets information on TBA-generated predictions for the given Event.
- `getEventRankings` — `GET /event/{event_key}/rankings`: Gets a list of team rankings for the Event.
- `getEventSimple` — `GET /event/{event_key}/simple`: Gets a short-form Event.
- `getEventTeams` — `GET /event/{event_key}/teams`: Gets a list of Team objects that competed in the given event.
- `getEventTeamsKeys` — `GET /event/{event_key}/teams/keys`: Gets a list of Team keys that competed in the given event.
- `getEventTeamsSimple` — `GET /event/{event_key}/teams/simple`: Gets a short-form list of Team objects that competed in the given event.
- `getEventTeamsStatuses` — `GET /event/{event_key}/teams/statuses`: Gets a key-value list of the event statuses for teams competing at the given event.

The other 40 operations are listed in `SDK_ENDPOINTS` in `src/client.ts`.

## Common mistakes

- Passing the year as a string to the SDK. SDK methods take `number` for `year` and `page_num`; the MCP tools validate them too.
- Forgetting the API key. Every operation is secured, so calls without `apiKey` will fail with an HTTP 401.
- Using a camelCase tool name. MCP tools use snake case: `get_team`, not `getTeam`.

## Verify

Run `bun test` inside `packages/apisguru-apis-thebluealliance.com-3.8.2-openapi/`.
