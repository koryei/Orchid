---
name: apisguru-apis-googleapis-com-language-v1beta2-openapi
description: Call the Cloud Natural Language API API (version v1beta2, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-language-v1beta2-openapi. Use when a task mentions Cloud Natural Language API or operations such as language.documents.analyzeEntities, language.documents.analyzeEntitySentiment, language.documents.analyzeSentiment.
---

# Cloud Natural Language API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Natural Language API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-language-v1beta2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-language-v1beta2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://language.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (7)

- `language.documents.analyzeEntities` — `POST /v1beta2/documents:analyzeEntities`: Finds named entities (currently proper names and common nouns) in the text along with entity…
- `language.documents.analyzeEntitySentiment` — `POST /v1beta2/documents:analyzeEntitySentiment`: Finds entities, similar to AnalyzeEntities in the text and analyzes sentiment associated with each…
- `language.documents.analyzeSentiment` — `POST /v1beta2/documents:analyzeSentiment`: Analyzes the sentiment of the provided text.
- `language.documents.analyzeSyntax` — `POST /v1beta2/documents:analyzeSyntax`: Analyzes the syntax of the text and provides sentence boundaries and tokenization along with part…
- `language.documents.annotateText` — `POST /v1beta2/documents:annotateText`: A convenience method that provides all syntax, sentiment, entity, and classification features in…
- `language.documents.classifyText` — `POST /v1beta2/documents:classifyText`: Classifies a document into categories.
- `language.documents.moderateText` — `POST /v1beta2/documents:moderateText`: Moderates a document for harmful and sensitive categories.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-language-v1beta2-openapi/`.
