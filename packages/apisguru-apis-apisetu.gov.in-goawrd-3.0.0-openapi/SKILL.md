---
name: apisguru-apis-apisetu-gov-in-goawrd-3-0-0-openapi
description: Call the Goa Water Resources Department, Goa API (version 3.0.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-goawrd-3.0.0-openapi. Use when a task mentions Goa Water Resources Department, Goa or operations such as ercer, pfdaw, tpcer.
---

# Goa Water Resources Department, Goa

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Goa Water Resources Department, Goa API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-goawrd-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-goawrd-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apisetu.gov.in/goawrd/v3`.
4. Authentication: API key (`apiKey`), API key (`clientId`).

## Operations (3)

- `ercer` — `POST /ercer/certificate`: Registration Certificate of Establishment Employing Contract Labour
- `pfdaw` — `POST /pfdaw/certificate`: Permission/ Certificate for Well
- `tpcer` — `POST /tpcer/certificate`: Permission/ Certificate for Transportation (Petroleum Products, Water etc.)

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-goawrd-3.0.0-openapi/`.
