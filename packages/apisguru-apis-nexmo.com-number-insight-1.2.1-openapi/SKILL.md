---
name: apisguru-apis-nexmo-com-number-insight-1-2-1-openapi
description: Call the Number Insight API API (version 1.2.1, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nexmo.com-number-insight-1.2.1-openapi. Use when a task mentions Number Insight API or operations such as getNumberInsightAsync, getNumberInsightAdvanced, getNumberInsightBasic.
---

# Number Insight API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Number Insight API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nexmo.com-number-insight-1.2.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nexmo.com-number-insight-1.2.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.nexmo.com/ni`.
4. Authentication: API key (`apiKey`), API key (`apiSecret`).

## Operations (4)

- `getNumberInsightAsync` — `GET /advanced/async/{format}`: Advanced Number Insight (async)
- `getNumberInsightAdvanced` — `GET /advanced/{format}`: Advanced Number Insight (sync)
- `getNumberInsightBasic` — `GET /basic/{format}`: Basic Number Insight
- `getNumberInsightStandard` — `GET /standard/{format}`: Standard Number Insight

## Verify

Run `bun test` inside `packages/apisguru-apis-nexmo.com-number-insight-1.2.1-openapi/`.
