---
name: apisguru-apis-dataflowkit-com-1-3-openapi
description: Call the Dataflow Kit Web Scraper API (version 1.3, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-dataflowkit.com-1.3-openapi. Use when a task mentions Dataflow Kit Web Scraper or operations such as url-to-pdf, url-to-screenshot, fetch.
---

# Dataflow Kit Web Scraper

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Dataflow Kit Web Scraper API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-dataflowkit.com-1.3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-dataflowkit.com-1.3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.dataflowkit.com/v1`.
4. Authentication: API key (`ApiKeyAuth`).

## Operations (5)

- `url-to-pdf` — `POST /convert/url/pdf`: Save web page as PDF
- `url-to-screenshot` — `POST /convert/url/screenshot`: Capture web page Screenshots.
- `fetch` — `POST /fetch`: Download web page content
- `parse` — `POST /parse`: Extract structured data from web pages
- `serp` — `POST /serp`: Collect search results from search engines

## Verify

Run `bun test` inside `packages/apisguru-apis-dataflowkit.com-1.3-openapi/`.
