---
name: apisguru-apis-apisetu-gov-in-edistrictup-3-0-0-openapi
description: Call the eDistrict Uttar Pradesh, Uttar Pradesh API (version 3.0.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-edistrictup-3.0.0-openapi. Use when a task mentions eDistrict Uttar Pradesh, Uttar Pradesh or operations such as btcer, ctcer, dmcer.
---

# eDistrict Uttar Pradesh, Uttar Pradesh

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the eDistrict Uttar Pradesh, Uttar Pradesh API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-edistrictup-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-edistrictup-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apisetu.gov.in/edistrictup/v3`.
4. Authentication: API key (`apiKey`), API key (`clientId`).

## Operations (6)

- `btcer` — `POST /btcer/certificate`: Birth Certificate
- `ctcer` — `POST /ctcer/certificate`: Caste Certificate
- `dmcer` — `POST /dmcer/certificate`: Domicile Certificate
- `dpicr` — `POST /dpicr/certificate`: Disabled Person Identity Card/ Certificate
- `dtcer` — `POST /dtcer/certificate`: Death Certificate
- `incer` — `POST /incer/certificate`: Income Certificate

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-edistrictup-3.0.0-openapi/`.
