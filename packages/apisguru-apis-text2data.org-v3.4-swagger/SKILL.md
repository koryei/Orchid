---
name: apisguru-apis-text2data-org-v3-4-swagger
description: Call the Text Analytics & Sentiment Analysis API api.text2data.com API (version v3.4, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-text2data.org-v3.4-swagger. Use when a task mentions Text Analytics & Sentiment Analysis API api.text2data.com or operations such as AnalyzeGet, AnalyzePost, CategorizeGet.
---

# Text Analytics & Sentiment Analysis API api.text2data.com

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Text Analytics & Sentiment Analysis API api.text2data.com API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-text2data.org-v3.4-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-text2data.org-v3.4-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.text2data.org`.
4. Authentication: API key (`PrivateKey`).

## Operations (6)

- `AnalyzeGet` — `GET /v3/Analyze`: Test api response without api key
- `AnalyzePost` — `POST /v3/Analyze`: Sentiment analysis service
- `CategorizeGet` — `GET /v3/Categorize`: Test api response without api key
- `CategorizePost` — `POST /v3/Categorize`: Document categorization service
- `ExtractGet` — `GET /v3/Extract`: Test api response without api key
- `ExtractPost` — `POST /v3/Extract`: Document extraction service

## Verify

Run `bun test` inside `packages/apisguru-apis-text2data.org-v3.4-swagger/`.
