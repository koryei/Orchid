---
name: apisguru-apis-googleapis-com-pagespeedonline-v5-openapi
description: Call the PageSpeed Insights API API (version v5, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-pagespeedonline-v5-openapi. Use when a task mentions PageSpeed Insights API or operations such as pagespeedonline.pagespeedapi.runpagespeed.
---

# PageSpeed Insights API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PageSpeed Insights API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-pagespeedonline-v5-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-pagespeedonline-v5-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://pagespeedonline.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (1)

- `pagespeedonline.pagespeedapi.runpagespeed` — `GET /pagespeedonline/v5/runPagespeed`: Runs PageSpeed analysis on the page at the specified URL, and returns PageSpeed scores, a list of…

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-pagespeedonline-v5-openapi/`.
