---
name: apisguru-apis-apisetu-gov-in-edistrictodisha-3-0-0-openapi
description: Call the eDistrict Odisha, Odisha API (version 3.0.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-edistrictodisha-3.0.0-openapi. Use when a task mentions eDistrict Odisha, Odisha or operations such as ctcer, ewcer, lhcer.
---

# eDistrict Odisha, Odisha

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the eDistrict Odisha, Odisha API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-edistrictodisha-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-edistrictodisha-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apisetu.gov.in/edistrictodisha/v3`.
4. Authentication: API key (`apiKey`), API key (`clientId`).

## Operations (6)

- `ctcer` — `POST /ctcer/certificate`: Caste Certificate
- `ewcer` — `POST /ewcer/certificate`: Economically Weaker Section Certificate
- `lhcer` — `POST /lhcer/certificate`: Legal Heir Certificate
- `obcer` — `POST /obcer/certificate`: OBC Certificate
- `ror1b` — `POST /ror1b/certificate`: Records of Rights
- `slcer` — `POST /slcer/certificate`: Solvency Certificate

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-edistrictodisha-3.0.0-openapi/`.
