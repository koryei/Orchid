---
name: apisguru-apis-wikimedia-org-1-0-0-swagger
description: Call the Wikimedia API (version 1.0.0, 35 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-wikimedia.org-1.0.0-swagger. Use when a task mentions Wikimedia or operations such as GET /feed/availability, POST /media/math/check/{type}, GET /media/math/formula/{hash}.
---

# Wikimedia

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Wikimedia API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-wikimedia.org-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-wikimedia.org-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://wikimedia.org/api/restv1`.
4. Authentication: API key (`mediawikiauth`).

## Operations (25 of 35 shown)

- `GET /feed/availability`: Gets availability of featured feed content for the apps by wiki domain.
- `POST /media/math/check/{type}`: Check and normalize a TeX formula.
- `GET /media/math/formula/{hash}`: Get a previously-stored formula
- `GET /media/math/render/{format}/{hash}`: Get rendered formula in the given format.
- `GET /metrics/bytes-difference/absolute/aggregate/{project}/{editor-type}/{page-type}/{granularity}/{start}/{end}`: Get the sum of absolute value of text bytes difference between current edit and previous one.
- `GET /metrics/bytes-difference/absolute/per-page/{project}/{page-title}/{editor-type}/{granularity}/{start}/{end}`: Get the sum of absolute text bytes difference per page.
- `GET /metrics/bytes-difference/net/aggregate/{project}/{editor-type}/{page-type}/{granularity}/{start}/{end}`: Get the sum of net text bytes difference between current edit and previous one.
- `GET /metrics/bytes-difference/net/per-page/{project}/{page-title}/{editor-type}/{granularity}/{start}/{end}`: Get the sum of net text bytes difference per page.
- `GET /metrics/edited-pages/aggregate/{project}/{editor-type}/{page-type}/{activity-level}/{granularity}/{start}/{end}`: Get edited-pages counts for a project.
- `GET /metrics/edited-pages/new/{project}/{editor-type}/{page-type}/{granularity}/{start}/{end}`: Get new pages counts for a project.
- `GET /metrics/edited-pages/top-by-absolute-bytes-difference/{project}/{editor-type}/{page-type}/{year}/{month}/{day}`: Get top 100 edited-pages by absolute bytes-difference.
- `GET /metrics/edited-pages/top-by-edits/{project}/{editor-type}/{page-type}/{year}/{month}/{day}`: Get top 100 edited-pages by edits count.
- `GET /metrics/edited-pages/top-by-net-bytes-difference/{project}/{editor-type}/{page-type}/{year}/{month}/{day}`: Get top 100 edited-pages by net bytes-difference.
- `GET /metrics/editors/aggregate/{project}/{editor-type}/{page-type}/{activity-level}/{granularity}/{start}/{end}`: Get editors counts for a project.
- `GET /metrics/editors/top-by-absolute-bytes-difference/{project}/{editor-type}/{page-type}/{year}/{month}/{day}`: Get top 100 editors by absolute bytes-difference.
- `GET /metrics/editors/top-by-edits/{project}/{editor-type}/{page-type}/{year}/{month}/{day}`: Get top 100 editors by edits count.
- `GET /metrics/editors/top-by-net-bytes-difference/{project}/{editor-type}/{page-type}/{year}/{month}/{day}`: Get top 100 editors by net bytes-difference.
- `GET /metrics/edits/aggregate/{project}/{editor-type}/{page-type}/{granularity}/{start}/{end}`: Get edits counts for a project.
- `GET /metrics/edits/per-page/{project}/{page-title}/{editor-type}/{granularity}/{start}/{end}`: Get edit counts for a page in a project.
- `GET /metrics/legacy/pagecounts/aggregate/{project}/{access-site}/{granularity}/{start}/{end}`: Given a project and a date range, returns a timeseries of pagecounts.
- `GET /metrics/pageviews/aggregate/{project}/{access}/{agent}/{granularity}/{start}/{end}`: Get pageview counts for a project.
- `GET /metrics/pageviews/per-article/{project}/{access}/{agent}/{article}/{granularity}/{start}/{end}`: Get pageview counts for a page.
- `GET /metrics/pageviews/top-by-country/{project}/{access}/{year}/{month}`: Get pageviews by country and access method.
- `GET /metrics/pageviews/top/{project}/{access}/{year}/{month}/{day}`: Get the most viewed articles for a project.
- `GET /metrics/registered-users/new/{project}/{granularity}/{start}/{end}`: Get newly registered users counts for a project.

## Verify

Run `bun test` inside `packages/apisguru-apis-wikimedia.org-1.0.0-swagger/`.
