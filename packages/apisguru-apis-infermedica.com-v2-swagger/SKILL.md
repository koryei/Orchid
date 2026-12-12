---
name: apisguru-apis-infermedica-com-v2-swagger
description: Call the Infermedica API API (version v2, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-infermedica.com-v2-swagger. Use when a task mentions Infermedica API or operations such as getConcepts, getConcept, getAllConditions.
---

# Infermedica API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Infermedica API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-infermedica.com-v2-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-infermedica.com-v2-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.infermedica.com/v2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (20)

- `getConcepts` — `GET /concepts`
- `getConcept` — `GET /concepts/{id}`
- `getAllConditions` — `GET /conditions`: List all conditions
- `getCondition` — `GET /conditions/{id}`: Get condition by id
- `computeDiagnosis` — `POST /diagnosis`: Query diagnostic engine
- `computeExplanation` — `POST /explain`: Query diagnostic engine for explanation
- `getDatabaseInfo` — `GET /info`: Get database information
- `getAllLabTests` — `GET /lab_tests`: List all lab tests
- `getLabTest` — `GET /lab_tests/{id}`: Get lab test by id
- `getMatchingObservation` — `GET /lookup`: Find observation matching given phrase
- `getMentions` — `POST /parse`: Find mentions of observations in given text
- `computeRationale` — `POST /rationale`: Query diagnostic engine for question rationale
- `computeRedFlags` — `POST /red_flags`: Query the diagnostic engine for possible red flag symptoms
- `getAllRiskFactors` — `GET /risk_factors`: List all risk factors
- `getRiskFactor` — `GET /risk_factors/{id}`: Get risk factor by id
- `getMatchingObservations` — `GET /search`: Find observations matching given phrase
- `getSuggestions` — `POST /suggest`: Query diagnostic engine for related symptoms
- `getAllSymptoms` — `GET /symptoms`: List all symptoms
- `getSymptom` — `GET /symptoms/{id}`: Get symptoms by id
- `computeTriage` — `POST /triage`: Query diagnostic engine for triage level

## Verify

Run `bun test` inside `packages/apisguru-apis-infermedica.com-v2-swagger/`.
