---
name: apisguru-apis-theracingapi-com-1-0-0-openapi
description: Call the The Racing API API (version 1.0.0, 51 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-theracingapi.com-1.0.0-openapi. Use when a task mentions The Racing API or operations such as listcoursesv1coursesget, listregionsv1coursesregionsget, searchdamsv1damssearchget.
---

# The Racing API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the The Racing API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-theracingapi.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-theracingapi.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.theracingapi.com/`.
4. Authentication: HTTP Basic (`HTTPBasic`).

## Operations (25 of 51 shown)

- `listcoursesv1coursesget` — `GET /v1/courses`: List Courses
- `listregionsv1coursesregionsget` — `GET /v1/courses/regions`: List Regions
- `searchdamsv1damssearchget` — `GET /v1/dams/search`: Search Dams
- `damclassanalysisv1damsdamidanalysisclassesget` — `GET /v1/dams/{dam_id}/analysis/classes`: Dam Class Analysis
- `damdistanceanalysisv1damsdamidanalysisdistancesget` — `GET /v1/dams/{dam_id}/analysis/distances`: Dam Distance Analysis
- `damresultsv1damsdamidresultsget` — `GET /v1/dams/{dam_id}/results`: Dam Results
- `searchdamsiresv1damsiressearchget` — `GET /v1/damsires/search`: Search Damsires
- `damsireclassanalysisv1damsiresdamsireidanalysisclassesget` — `GET /v1/damsires/{damsire_id}/analysis/classes`: Damsire Class Analysis
- `damsiredistanceanalysisv1damsiresdamsireidanalysisdistancesget` — `GET /v1/damsires/{damsire_id}/analysis/distances`: Damsire Distance Analysis
- `damsireresultsv1damsiresdamsireidresultsget` — `GET /v1/damsires/{damsire_id}/results`: Damsire Results
- `searchhorsesv1horsessearchget` — `GET /v1/horses/search`: Search Horses
- `horsedistancetimeanalysisv1horseshorseidanalysisdistancetimesget` — `GET /v1/horses/{horse_id}/analysis/distance-times`: Horse Distance Time Analysis
- `horseresultsv1horseshorseidresultsget` — `GET /v1/horses/{horse_id}/results`: Horse Results
- `searchjockeysv1jockeyssearchget` — `GET /v1/jockeys/search`: Search Jockeys
- `jockeycourseanalysisv1jockeysjockeyidanalysiscoursesget` — `GET /v1/jockeys/{jockey_id}/analysis/courses`: Jockey Course Analysis
- `jockeydistanceanalysisv1jockeysjockeyidanalysisdistancesget` — `GET /v1/jockeys/{jockey_id}/analysis/distances`: Jockey Distance Analysis
- `jockeyowneranalysisv1jockeysjockeyidanalysisownersget` — `GET /v1/jockeys/{jockey_id}/analysis/owners`: Jockey Owner Analysis
- `jockeytraineranalysisv1jockeysjockeyidanalysistrainersget` — `GET /v1/jockeys/{jockey_id}/analysis/trainers`: Jockey Trainer Analysis
- `jockeyresultsv1jockeysjockeyidresultsget` — `GET /v1/jockeys/{jockey_id}/results`: Jockey Results
- `listmeetsv1northamericameetsget` — `GET /v1/north-america/meets`: List Meets
- `meetentriesv1northamericameetsmeetidentriesget` — `GET /v1/north-america/meets/{meet_id}/entries`: Meet Entries
- `meetresultsv1northamericameetsmeetidresultsget` — `GET /v1/north-america/meets/{meet_id}/results`: Meet Results
- `searchownersv1ownerssearchget` — `GET /v1/owners/search`: Search Owners
- `ownercourseanalysisv1ownersowneridanalysiscoursesget` — `GET /v1/owners/{owner_id}/analysis/courses`: Owner Course Analysis
- `ownerdistanceanalysisv1ownersowneridanalysisdistancesget` — `GET /v1/owners/{owner_id}/analysis/distances`: Owner Distance Analysis

## Verify

Run `bun test` inside `packages/apisguru-apis-theracingapi.com-1.0.0-openapi/`.
