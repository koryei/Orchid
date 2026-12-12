---
name: apisguru-apis-googleapis-com-webmasters-v3-openapi
description: Call the Search Console API API (version v3, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-webmasters-v3-openapi. Use when a task mentions Search Console API or operations such as webmasters.sites.list, webmasters.sites.get, webmasters.sites.add.
---

# Search Console API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Search Console API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-webmasters-v3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-webmasters-v3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.googleapis.com/webmasters/v3`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (9)

- `webmasters.sites.list` — `GET /sites`: Lists the user's Search Console sites.
- `webmasters.sites.get` — `GET /sites/{siteUrl}`: Retrieves information about specific site.
- `webmasters.sites.add` — `PUT /sites/{siteUrl}`: Adds a site to the set of the user's sites in Search Console.
- `webmasters.sites.delete` — `DELETE /sites/{siteUrl}`: Removes a site from the set of the user's Search Console sites.
- `webmasters.searchanalytics.query` — `POST /sites/{siteUrl}/searchAnalytics/query`: Query your data with filters and parameters that you define.
- `webmasters.sitemaps.list` — `GET /sites/{siteUrl}/sitemaps`: Lists the sitemaps-entries submitted for this site, or included in the sitemap index file (if…
- `webmasters.sitemaps.get` — `GET /sites/{siteUrl}/sitemaps/{feedpath}`: Retrieves information about a specific sitemap.
- `webmasters.sitemaps.submit` — `PUT /sites/{siteUrl}/sitemaps/{feedpath}`: Submits a sitemap for a site.
- `webmasters.sitemaps.delete` — `DELETE /sites/{siteUrl}/sitemaps/{feedpath}`: Deletes a sitemap from this site.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-webmasters-v3-openapi/`.
