---
name: apisguru-apis-googleapis-com-searchconsole-v1-openapi
description: Call the Google Search Console API API (version v1, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-searchconsole-v1-openapi. Use when a task mentions Google Search Console API or operations such as searchconsole.urlInspection.index.inspect, searchconsole.urlTestingTools.mobileFriendlyTest.run, webmasters.sites.list.
---

# Google Search Console API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Search Console API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-searchconsole-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-searchconsole-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://searchconsole.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (11)

- `searchconsole.urlInspection.index.inspect` — `POST /v1/urlInspection/index:inspect`: Index inspection.
- `searchconsole.urlTestingTools.mobileFriendlyTest.run` — `POST /v1/urlTestingTools/mobileFriendlyTest:run`: Runs Mobile-Friendly Test for a given URL.
- `webmasters.sites.list` — `GET /webmasters/v3/sites`: Lists the user's Search Console sites.
- `webmasters.sites.get` — `GET /webmasters/v3/sites/{siteUrl}`: Retrieves information about specific site.
- `webmasters.sites.add` — `PUT /webmasters/v3/sites/{siteUrl}`: Adds a site to the set of the user's sites in Search Console.
- `webmasters.sites.delete` — `DELETE /webmasters/v3/sites/{siteUrl}`: Removes a site from the set of the user's Search Console sites.
- `webmasters.searchanalytics.query` — `POST /webmasters/v3/sites/{siteUrl}/searchAnalytics/query`: Query your data with filters and parameters that you define.
- `webmasters.sitemaps.list` — `GET /webmasters/v3/sites/{siteUrl}/sitemaps`: Lists the sitemaps-entries(/webmaster-tools/v3/sitemaps) submitted for this site, or included in…
- `webmasters.sitemaps.get` — `GET /webmasters/v3/sites/{siteUrl}/sitemaps/{feedpath}`: Retrieves information about a specific sitemap.
- `webmasters.sitemaps.submit` — `PUT /webmasters/v3/sites/{siteUrl}/sitemaps/{feedpath}`: Submits a sitemap for a site.
- `webmasters.sitemaps.delete` — `DELETE /webmasters/v3/sites/{siteUrl}/sitemaps/{feedpath}`: Deletes a sitemap from the Sitemaps report.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-searchconsole-v1-openapi/`.
