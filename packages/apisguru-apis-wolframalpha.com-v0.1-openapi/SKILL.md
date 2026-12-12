---
name: apisguru-apis-wolframalpha-com-v0-1-openapi
description: Call the Wolfram API (version v0.1, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-wolframalpha.com-v0.1-openapi. Use when a task mentions Wolfram or operations such as getWolframCloudResults, getWolframAlphaResults.
---

# Wolfram

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Wolfram API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-wolframalpha.com-v0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-wolframalpha.com-v0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.wolframalpha.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `getWolframCloudResults` — `GET /api/v1/cloud-plugin`: Evaluate Wolfram Language code
- `getWolframAlphaResults` — `GET /api/v1/llm-api`: Get WolframAlpha results

## Verify

Run `bun test` inside `packages/apisguru-apis-wolframalpha.com-v0.1-openapi/`.
