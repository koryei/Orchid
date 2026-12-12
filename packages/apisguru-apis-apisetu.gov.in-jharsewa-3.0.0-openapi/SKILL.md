---
name: apisguru-apis-apisetu-gov-in-jharsewa-3-0-0-openapi
description: Call the Jharsewa (eDistrict), Jharkhand API (version 3.0.0, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-jharsewa-3.0.0-openapi. Use when a task mentions Jharsewa (eDistrict), Jharkhand or operations such as btcer, ctcer, dtcer.
---

# Jharsewa (eDistrict), Jharkhand

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Jharsewa (eDistrict), Jharkhand API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-jharsewa-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-jharsewa-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apisetu.gov.in/jharsewa/v3`.
4. Authentication: API key (`apiKey`), API key (`clientId`).

## Operations (7)

- `btcer` — `POST /btcer/certificate`: Birth Certificate
- `ctcer` — `POST /ctcer/certificate`: Caste Certificate
- `dtcer` — `POST /dtcer/certificate`: Death Certificate
- `ewcer` — `POST /ewcer/certificate`: Economically Weaker Section Certificate
- `incer` — `POST /incer/certificate`: Income Certificate
- `rmcer` — `POST /rmcer/certificate`: Marriage Certificate
- `rscer` — `POST /rscer/certificate`: Residence Certificate

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-jharsewa-3.0.0-openapi/`.
