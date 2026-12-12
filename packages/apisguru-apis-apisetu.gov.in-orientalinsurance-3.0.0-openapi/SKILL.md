---
name: apisguru-apis-apisetu-gov-in-orientalinsurance-3-0-0-openapi
description: Call the The Oriental Insurance Co. Ltd. API (version 3.0.0, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-orientalinsurance-3.0.0-openapi. Use when a task mentions The Oriental Insurance Co. Ltd. or operations such as cripc, cvipc, egipc.
---

# The Oriental Insurance Co. Ltd.

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the The Oriental Insurance Co. Ltd. API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-orientalinsurance-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-orientalinsurance-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apisetu.gov.in/orientalinsurance/v3`.
4. Authentication: API key (`apiKey`), API key (`clientId`).

## Operations (10)

- `cripc` — `POST /cripc/certificate`: Insurance Policy - Car
- `cvipc` — `POST /cvipc/certificate`: Insurance Policy - Commercial Vehicle
- `egipc` — `POST /egipc/certificate`: Insurance Policy - Engineering
- `hlipc` — `POST /hlipc/certificate`: Insurance Policy - Health
- `hmipc` — `POST /hmipc/certificate`: Insurance Policy - Home
- `mripc` — `POST /mripc/certificate`: Insurance Policy - Marine
- `podoc` — `POST /podoc/certificate`: Policy Document
- `pripc` — `POST /pripc/certificate`: Insurance Policy - Property
- `tripc` — `POST /tripc/certificate`: Insurance Policy - Travel
- `twipc` — `POST /twipc/certificate`: Insurance Policy - Two Wheeler

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-orientalinsurance-3.0.0-openapi/`.
