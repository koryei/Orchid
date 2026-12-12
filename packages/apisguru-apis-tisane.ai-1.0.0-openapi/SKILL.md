---
name: apisguru-apis-tisane-ai-1-0-0-openapi
description: Call the Tisane API Documentation API (version 1.0.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-tisane.ai-1.0.0-openapi. Use when a task mentions Tisane API Documentation or operations such as listHypernyms, listHyponyms, listInflectedForms.
---

# Tisane API Documentation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Tisane API Documentation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-tisane.ai-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-tisane.ai-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.tisane.ai`.
4. Authentication: none declared in the OpenAPI document.

## Operations (6)

- `listHypernyms` — `GET /hypernyms`: List hypernyms
- `listHyponyms` — `GET /hyponyms`: List hyponyms
- `listInflectedForms` — `GET /inflections`: List inflected forms
- `getFamilyDetails` — `GET /lm/family`: Get family details
- `listWordSenses` — `GET /senses`: List word senses
- `listFeatureValues` — `GET /values`: List feature values

## Verify

Run `bun test` inside `packages/apisguru-apis-tisane.ai-1.0.0-openapi/`.
