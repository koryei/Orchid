---
name: apisguru-apis-apisetu-gov-in-hsscboardmh-3-0-0-openapi
description: Call the Maharashtra State Board of Secondary and Higher Secondary Education, Maharashtra API (version 3.0.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-hsscboardmh-3.0.0-openapi. Use when a task mentions Maharashtra State Board of Secondary and Higher Secondary Education, Maharashtra or operations such as hpcer, hscer, spcer.
---

# Maharashtra State Board of Secondary and Higher Secondary Education, Maharashtra

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Maharashtra State Board of Secondary and Higher Secondary Education, Maharashtra API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-hsscboardmh-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-hsscboardmh-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apisetu.gov.in/hsscboardmh/v3`.
4. Authentication: API key (`apiKey`), API key (`clientId`).

## Operations (4)

- `hpcer` — `POST /hpcer/certificate`: Class XII Passing Certificate
- `hscer` — `POST /hscer/certificate`: Class XII Marksheet
- `spcer` — `POST /spcer/certificate`: Class X Passing Certificate
- `sscer` — `POST /sscer/certificate`: Class X Marksheet

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-hsscboardmh-3.0.0-openapi/`.
