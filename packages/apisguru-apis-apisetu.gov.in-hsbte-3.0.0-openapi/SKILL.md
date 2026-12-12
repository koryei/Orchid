---
name: apisguru-apis-apisetu-gov-in-hsbte-3-0-0-openapi
description: Call the Haryana State Board of Technical Education, Haryana API (version 3.0.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-hsbte-3.0.0-openapi. Use when a task mentions Haryana State Board of Technical Education, Haryana or operations such as dgmst.
---

# Haryana State Board of Technical Education, Haryana

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Haryana State Board of Technical Education, Haryana API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-hsbte-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-hsbte-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apisetu.gov.in/hsbte/v3`.
4. Authentication: API key (`apiKey`), API key (`clientId`).

## Operations (1)

- `dgmst` — `POST /dgmst/certificate`: Degree/ Diploma Marksheet

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-hsbte-3.0.0-openapi/`.
