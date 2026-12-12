---
name: apisguru-apis-parliament-uk-oralquestions-v1-openapi
description: Call the House of Commons Oral and Written Questions API API (version v1, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-parliament.uk-oralquestions-v1-openapi. Use when a task mentions House of Commons Oral and Written Questions API or operations such as PublishedEarlyDayMotionGet, GET /EarlyDayMotions/list, PublishedOralQuestionGet.
---

# House of Commons Oral and Written Questions API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the House of Commons Oral and Written Questions API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-parliament.uk-oralquestions-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-parliament.uk-oralquestions-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://oralquestionsandmotions-api.parliament.uk`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `PublishedEarlyDayMotionGet` — `GET /EarlyDayMotion/{id}`: Returns a single Early Day Motion by ID
- `GET /EarlyDayMotions/list`: Returns a list of Early Day Motions
- `PublishedOralQuestionGet` — `GET /oralquestions/list`: Returns a list of oral questions
- `PublishedOralQuestionTimeGet` — `GET /oralquestiontimes/list`: Returns a list of oral question times

## Verify

Run `bun test` inside `packages/apisguru-apis-parliament.uk-oralquestions-v1-openapi/`.
