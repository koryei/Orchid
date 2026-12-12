---
name: apisguru-apis-datumbox-com-1-0-openapi
description: Call the api.datumbox.com API (version 1.0, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-datumbox.com-1.0-openapi. Use when a task mentions api.datumbox.com or operations such as AdultContentDetection, CommercialDetection, DocumentSimilarity.
---

# api.datumbox.com

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the api.datumbox.com API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-datumbox.com-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-datumbox.com-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.datumbox.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (14)

- `AdultContentDetection` — `POST /1.0/AdultContentDetection.json`: Classifies the Document as adult or noadult
- `CommercialDetection` — `POST /1.0/CommercialDetection.json`: Classifies the Document as commercial or nocommercial
- `DocumentSimilarity` — `POST /1.0/DocumentSimilarity.json`: Estimates the similarity between 2 Documents
- `EducationalDetection` — `POST /1.0/EducationalDetection.json`: Classifies the Document as educational or noeducational
- `GenderDetection` — `POST /1.0/GenderDetection.json`: Gender Detection Service
- `KeywordExtraction` — `POST /1.0/KeywordExtraction.json`: Extracts the Keywords of the Document
- `LanguageDetection` — `POST /1.0/LanguageDetection.json`: Identifies the Language of the Document
- `ReadabilityAssessment` — `POST /1.0/ReadabilityAssessment.json`: Evaluates the Readability of the Document
- `SentimentAnalysis` — `POST /1.0/SentimentAnalysis.json`: Identifies the Sentiment of the Document
- `SpamDetection` — `POST /1.0/SpamDetection.json`: Classifies the Document as spam or nospam
- `SubjectivityAnalysis` — `POST /1.0/SubjectivityAnalysis.json`: Classifies Document as Subjective or Objective
- `TextExtraction` — `POST /1.0/TextExtraction.json`: Extracts the clear text from Webpage
- `TopicClassification` — `POST /1.0/TopicClassification.json`: Identifies the Topic of the Document
- `TwitterSentimentAnalysis` — `POST /1.0/TwitterSentimentAnalysis.json`: Identifies the Sentiment of Twitter Messages

## Verify

Run `bun test` inside `packages/apisguru-apis-datumbox.com-1.0-openapi/`.
