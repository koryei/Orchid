---
name: apisguru-apis-googleapis-com-pagespeedonline-v1-openapi
description: Call the PageSpeed Insights API (version v1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-pagespeedonline-v1-openapi. Use when a task mentions PageSpeed Insights or operations such as pagespeedonline.pagespeedapi.runpagespeed.
---

# PageSpeed Insights

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PageSpeed Insights API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-pagespeedonline-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-pagespeedonline-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.googleapis.com/pagespeedonline/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `pagespeedonline.pagespeedapi.runpagespeed` — `GET /runPagespeed`: Runs PageSpeed analysis on the page at the specified URL, and returns a PageSpeed score, a list of…

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-pagespeedonline-v1-openapi/`.
