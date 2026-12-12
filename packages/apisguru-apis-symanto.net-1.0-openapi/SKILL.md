---
name: apisguru-apis-symanto-net-1-0-openapi
description: Call the Psycholinguistic Text Analytics API (version 1.0, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-symanto.net-1.0-openapi. Use when a task mentions Psycholinguistic Text Analytics or operations such as communication, ekman-emotion, emotion.
---

# Psycholinguistic Text Analytics

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Psycholinguistic Text Analytics API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-symanto.net-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-symanto.net-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.symanto.net`.
4. Authentication: API key (`apiKeyHeader`).

## Operations (7)

- `communication` — `POST /communication`: Communication & Tonality
- `ekman-emotion` — `POST /ekman-emotion`: Emotion Analysis
- `emotion` — `POST /emotion`: Emotion Analysis
- `language-detection` — `POST /language-detection`: Language Detection
- `personality` — `POST /personality`: Personality Traits
- `sentiment` — `POST /sentiment`: Sentiment Analysis
- `topic-sentiment` — `POST /topic-sentiment`: Extracts topics and sentiments and relates them.

## Verify

Run `bun test` inside `packages/apisguru-apis-symanto.net-1.0-openapi/`.
