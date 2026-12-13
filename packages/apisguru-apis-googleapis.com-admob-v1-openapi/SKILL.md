---
name: apisguru-apis-googleapis-com-admob-v1-openapi
description: Call the AdMob API API (version v1, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-admob-v1-openapi. Use when a task mentions AdMob API or operations such as admob.accounts.list, admob.accounts.get, admob.accounts.adUnits.list.
---

# AdMob API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AdMob API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-admob-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-admob-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://admob.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (6)

- `admob.accounts.list` — `GET /v1/accounts`: Lists the AdMob publisher account that was most recently signed in to from the AdMob UI.
- `admob.accounts.get` — `GET /v1/{name}`: Gets information about the specified AdMob publisher account.
- `admob.accounts.adUnits.list` — `GET /v1/{parent}/adUnits`: List the ad units under the specified AdMob account.
- `admob.accounts.apps.list` — `GET /v1/{parent}/apps`: List the apps under the specified AdMob account.
- `admob.accounts.mediationReport.generate` — `POST /v1/{parent}/mediationReport:generate`: Generates an AdMob mediation report based on the provided report specification.
- `admob.accounts.networkReport.generate` — `POST /v1/{parent}/networkReport:generate`: Generates an AdMob Network report based on the provided report specification.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-admob-v1-openapi/`.
