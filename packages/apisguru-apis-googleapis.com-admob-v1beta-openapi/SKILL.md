---
name: apisguru-apis-googleapis-com-admob-v1beta-openapi
description: Call the AdMob API API (version v1beta, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-admob-v1beta-openapi. Use when a task mentions AdMob API or operations such as admob.accounts.list, admob.accounts.get, admob.accounts.mediationGroups.patch.
---

# AdMob API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AdMob API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-admob-v1beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-admob-v1beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://admob.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (19)

- `admob.accounts.list` — `GET /v1beta/accounts`: Lists the AdMob publisher account that was most recently signed in to from the AdMob UI.
- `admob.accounts.get` — `GET /v1beta/{name}`: Gets information about the specified AdMob publisher account.
- `admob.accounts.mediationGroups.patch` — `PATCH /v1beta/{name}`: Update the specified mediation group under the specified AdMob account.
- `admob.accounts.mediationGroups.mediationAbExperiments.stop` — `POST /v1beta/{name}:stop`: Stop the mediation A/B experiment and choose a variant.
- `admob.accounts.adSources.list` — `GET /v1beta/{parent}/adSources`: List the ad sources.
- `admob.accounts.adUnits.adUnitMappings.list` — `GET /v1beta/{parent}/adUnitMappings`: List ad unit mappings under the specified AdMob account and ad unit.
- `admob.accounts.adUnits.adUnitMappings.create` — `POST /v1beta/{parent}/adUnitMappings`: Create an ad unit mapping under the specific AdMob account and ad unit.
- `admob.accounts.adUnitMappings.batchCreate` — `POST /v1beta/{parent}/adUnitMappings:batchCreate`: Batch create the ad unit mappings under the specific AdMob account.
- `admob.accounts.adUnits.list` — `GET /v1beta/{parent}/adUnits`: List the ad units under the specified AdMob account.
- `admob.accounts.adUnits.create` — `POST /v1beta/{parent}/adUnits`: Creates an ad unit under the specified AdMob account.
- `admob.accounts.adSources.adapters.list` — `GET /v1beta/{parent}/adapters`: List the adapters of the ad source.
- `admob.accounts.apps.list` — `GET /v1beta/{parent}/apps`: List the apps under the specified AdMob account.
- `admob.accounts.apps.create` — `POST /v1beta/{parent}/apps`: Creates an app under the specified AdMob account.
- `admob.accounts.campaignReport.generate` — `POST /v1beta/{parent}/campaignReport:generate`: Generates Campaign Report based on provided specifications.
- `admob.accounts.mediationGroups.mediationAbExperiments.create` — `POST /v1beta/{parent}/mediationAbExperiments`: Create an A/B testing experiment for a specified AdMob account and a mediation group.
- `admob.accounts.mediationGroups.list` — `GET /v1beta/{parent}/mediationGroups`: List mediation groups under the specified AdMob account.
- `admob.accounts.mediationGroups.create` — `POST /v1beta/{parent}/mediationGroups`: Create a mediation group under the specific AdMob account.
- `admob.accounts.mediationReport.generate` — `POST /v1beta/{parent}/mediationReport:generate`: Generates an AdMob mediation report based on the provided report specification.
- `admob.accounts.networkReport.generate` — `POST /v1beta/{parent}/networkReport:generate`: Generates an AdMob Network report based on the provided report specification.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-admob-v1beta-openapi/`.
