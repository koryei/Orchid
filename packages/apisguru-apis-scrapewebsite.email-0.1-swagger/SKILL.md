---
name: apisguru-apis-scrapewebsite-email-0-1-swagger
description: Call the Scrape Website Email API API (version 0.1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-scrapewebsite.email-0.1-swagger. Use when a task mentions Scrape Website Email API or operations such as GET-v1-ping---format-, GET-v1-scrapeemails---format-, GET-v1-scrapestorelinks---format-.
---

# Scrape Website Email API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Scrape Website Email API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-scrapewebsite.email-0.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-scrapewebsite.email-0.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://scrapewebsite.email`.
4. Authentication: none declared in the OpenAPI document.

## Operations (3)

- `GET-v1-ping---format-` — `GET /v1/ping.json`: Returns whether the system is up.
- `GET-v1-scrapeemails---format-` — `GET /v1/scrape_emails.json`: Returns a list of emails scraped by priority (ie. e-mails appear on top level pages are first)…
- `GET-v1-scrapestorelinks---format-` — `GET /v1/scrape_store_links.json`: Attempts to grab the google store url or the ios store url for a site, after searching through the…

## Verify

Run `bun test` inside `packages/apisguru-apis-scrapewebsite.email-0.1-swagger/`.
