---
name: apisguru-apis-googleapis-com-commentanalyzer-v1alpha1-openapi
description: Call the Perspective Comment Analyzer API API (version v1alpha1, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-commentanalyzer-v1alpha1-openapi. Use when a task mentions Perspective Comment Analyzer API or operations such as commentanalyzer.comments.analyze, commentanalyzer.comments.suggestscore.
---

# Perspective Comment Analyzer API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Perspective Comment Analyzer API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-commentanalyzer-v1alpha1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-commentanalyzer-v1alpha1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://commentanalyzer.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (2)

- `commentanalyzer.comments.analyze` — `POST /v1alpha1/comments:analyze`: Analyzes the provided text and returns scores for requested attributes.
- `commentanalyzer.comments.suggestscore` — `POST /v1alpha1/comments:suggestscore`: Suggest comment scores as training data.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-commentanalyzer-v1alpha1-openapi/`.
