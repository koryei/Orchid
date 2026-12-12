---
name: apisguru-apis-geneea-com-1-0-swagger
description: Call the Geneea Natural Language Processing API (version 1.0, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-geneea.com-1.0-swagger. Use when a task mentions Geneea Natural Language Processing or operations such as getInfo, correctionGet, correctionPost.
---

# Geneea Natural Language Processing

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Geneea Natural Language Processing API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-geneea.com-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-geneea.com-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.geneea.com`.
4. Authentication: API key (`userkey`).

## Operations (12)

- `getInfo` — `GET /account`: Information about current user account
- `correctionGet` — `GET /s1/correction`: Performs text correction (diacritization) on the given document
- `correctionPost` — `POST /s1/correction`: Performs text correction (diacritization) on the given document
- `entitiesGet` — `GET /s1/entities`: Performs named-entity recognition on the given document
- `entitiesPost` — `POST /s1/entities`: Performs named-entity recognition on the given document
- `lemmatizeGet` — `GET /s1/lemmatize`: Performs lemmatization on the given document
- `lemmatizePost` — `POST /s1/lemmatize`: Performs lemmatization on the given document
- `sentimentGet` — `GET /s1/sentiment`: Performs sentiment analysis on the given document
- `sentimentPost` — `POST /s1/sentiment`: Performs sentiment analysis on the given document
- `topicGet` — `GET /s1/topic`: Performs topic detection on the given document
- `topicPost` — `POST /s1/topic`: Performs topic detection on the given document
- `status` — `GET /status`: Gets status of the Interpretor service

## Verify

Run `bun test` inside `packages/apisguru-apis-geneea.com-1.0-swagger/`.
