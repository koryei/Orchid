---
name: apisguru-apis-botify-com-1-0-0-openapi
description: Call the Botify API API (version 1.0.0, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-botify.com-1.0.0-openapi. Use when a task mentions Botify API or operations such as getProjectAnalyses, getAnalysisSummary, getCrawlStatistics.
---

# Botify API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Botify API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-botify.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-botify.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.botify.com/v1`.
4. Authentication: API key (`DjangoRestToken`).

## Operations (25 of 26 shown)

- `getProjectAnalyses` — `GET /analyses/{username}/{project_slug}`: List all analyses for a project
- `getAnalysisSummary` — `GET /analyses/{username}/{project_slug}/{analysis_slug}`: Get an Analysis detail
- `getCrawlStatistics` — `GET /analyses/{username}/{project_slug}/{analysis_slug}/crawl_statistics`: Return global statistics for an analysis
- `getCrawlStatisticsByFrequency` — `GET /analyses/{username}/{project_slug}/{analysis_slug}/crawl_statistics/time`: Return crawl statistics grouped by time frequency (1 min, 5 mins or 60 min)
- `getCrawlStatisticsUrls` — `GET /analyses/{username}/{project_slug}/{analysis_slug}/crawl_statistics/urls/{list_type}`: Return a list of 1000 latest URLs crawled (all crawled URLs or only URLS with HTTP errors)
- `getGanalyticsOrphanURLs` — `GET /analyses/{username}/{project_slug}/{analysis_slug}/features/ganalytics/orphan_urls/{medium}/{source}`: List of Orphan URLs
- `getLinksPercentiles` — `GET /analyses/{username}/{project_slug}/{analysis_slug}/features/links/percentiles`: Get inlinks percentiles
- `getPageRankLost` — `GET /analyses/{username}/{project_slug}/{analysis_slug}/features/pagerank/lost`: Lost pagerank
- `getSitemapsReport` — `GET /analyses/{username}/{project_slug}/{analysis_slug}/features/sitemaps/report`: Get global information of the sitemaps found (sitemaps indexes, invalid sitemaps urls, etc
- `getSitemapsSamplesOutOfConfig` — `GET /analyses/{username}/{project_slug}/{analysis_slug}/features/sitemaps/samples/out_of_config`: Sample list of URLs which were found in your sitemaps but outside of the
- `getSitemapsSamplesSitemapsOnly` — `GET /analyses/{username}/{project_slug}/{analysis_slug}/features/sitemaps/samples/sitemap_only`: Sample list of URLs which were found in your sitemaps, within the project
- `getLinksTopDomains` — `GET /analyses/{username}/{project_slug}/{analysis_slug}/features/top_domains/domains`: Top domains
- `getLinksTopSubdomains` — `GET /analyses/{username}/{project_slug}/{analysis_slug}/features/top_domains/subdomains`: Top subddomains
- `getUrls` — `POST /analyses/{username}/{project_slug}/{analysis_slug}/urls`: Executes a query and returns a paginated response
- `getUrlsAggs` — `POST /analyses/{username}/{project_slug}/{analysis_slug}/urls/aggs`: Query aggregator
- `getUrlsDatamodel` — `GET /analyses/{username}/{project_slug}/{analysis_slug}/urls/datamodel`: Gets an Analysis datamodel
- `getUrlsExports` — `GET /analyses/{username}/{project_slug}/{analysis_slug}/urls/export`: A list of the CSV Exports requests and their current status
- `createUrlsExport` — `POST /analyses/{username}/{project_slug}/{analysis_slug}/urls/export`: Creates a new UrlExport object and starts a task that will export the results into a csv
- `getUrlsExportStatus` — `GET /analyses/{username}/{project_slug}/{analysis_slug}/urls/export/{url_export_id}`: Checks the status of an CSVUrlExportJob object
- `getUrlsSuggestedFilters` — `POST /analyses/{username}/{project_slug}/{analysis_slug}/urls/suggested_filters`: Return most frequent segments (= suggested patterns in the previous version)
- `getUrlDetail` — `GET /analyses/{username}/{project_slug}/{analysis_slug}/urls/{url}`: Gets the detail of an URL for an analysis
- `getUserProjects` — `GET /projects/{username}`: List all active projects for the user
- `testUrlRewritingRules` — `POST /projects/{username}/{project_slug}/features/url_rewriting/rules_validator`: Match and replace parts of a URL based on rules passed in POST data
- `getSavedFilters` — `GET /projects/{username}/{project_slug}/filters`: List all the project's saved filters (each filter's name, ID and filter value)
- `getSavedFilter` — `GET /projects/{username}/{project_slug}/filters/{identifier}`: Retrieves a specific saved filter's name, ID and filter value

## Verify

Run `bun test` inside `packages/apisguru-apis-botify.com-1.0.0-openapi/`.
