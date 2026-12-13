---
name: apisguru-apis-apisetu-gov-in-eservicearunachal-3-0-0-openapi
description: Call the eService (eDistrict), Arunachal Pradesh API (version 3.0.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-eservicearunachal-3.0.0-openapi. Use when a task mentions eService (eDistrict), Arunachal Pradesh or operations such as chcer, dmcer, dpcer.
---

# eService (eDistrict), Arunachal Pradesh

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the eService (eDistrict), Arunachal Pradesh API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-eservicearunachal-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-eservicearunachal-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apisetu.gov.in/eservicearunachal/v3`.
4. Authentication: API key (`apiKey`), API key (`clientId`).

## Operations (6)

- `chcer` — `POST /chcer/certificate`: Character Certificate
- `dmcer` — `POST /dmcer/certificate`: Domicile Certificate
- `dpcer` — `POST /dpcer/certificate`: Dependency Certificate
- `incer` — `POST /incer/certificate`: Income Certificate
- `rscer` — `POST /rscer/certificate`: Residence Certificate
- `shcer` — `POST /shcer/certificate`: SC/ST Certificate

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-eservicearunachal-3.0.0-openapi/`.
