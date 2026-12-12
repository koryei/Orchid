---
name: apisguru-apis-googleapis-com-playdeveloperreporting-v1alph-27c1c
description: Call the Google Play Developer Reporting API API (version v1alpha1, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-playdeveloperreporting-v1alpha1-openapi. Use when a task mentions Google Play Developer Reporting API or operations such as playdeveloperreporting.apps.search, playdeveloperreporting.vitals.stuckbackgroundwakelockrate.get, playdeveloperreporting.apps.fetchReleaseFilterOptions.
---

# Google Play Developer Reporting API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Play Developer Reporting API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-playdeveloperreporting-v1alpha1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-playdeveloperreporting-v1alpha1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://playdeveloperreporting.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (7)

- `playdeveloperreporting.apps.search` — `GET /v1alpha1/apps:search`: Searches for Apps accessible by the user.
- `playdeveloperreporting.vitals.stuckbackgroundwakelockrate.get` — `GET /v1alpha1/{name}`: Describes the properties of the metric set.
- `playdeveloperreporting.apps.fetchReleaseFilterOptions` — `GET /v1alpha1/{name}:fetchReleaseFilterOptions`: Describes filtering options for releases.
- `playdeveloperreporting.vitals.stuckbackgroundwakelockrate.query` — `POST /v1alpha1/{name}:query`: Queries the metrics in the metric set.
- `playdeveloperreporting.anomalies.list` — `GET /v1alpha1/{parent}/anomalies`: Lists anomalies in any of the datasets.
- `playdeveloperreporting.vitals.errors.issues.search` — `GET /v1alpha1/{parent}/errorIssues:search`: Searches all error issues in which reports have been grouped.
- `playdeveloperreporting.vitals.errors.reports.search` — `GET /v1alpha1/{parent}/errorReports:search`: Searches all error reports received for an app.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-playdeveloperreporting-v1alpha1-openapi/`.
