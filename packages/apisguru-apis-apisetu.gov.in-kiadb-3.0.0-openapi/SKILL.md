---
name: apisguru-apis-apisetu-gov-in-kiadb-3-0-0-openapi
description: Call the Karnataka Industrial Areas Development Board, Karnataka API (version 3.0.0, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-kiadb-3.0.0-openapi. Use when a task mentions Karnataka Industrial Areas Development Board, Karnataka or operations such as alltr, bknoc, bpcer.
---

# Karnataka Industrial Areas Development Board, Karnataka

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Karnataka Industrial Areas Development Board, Karnataka API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-kiadb-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-kiadb-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apisetu.gov.in/kiadb/v3`.
4. Authentication: API key (`apiKey`), API key (`clientId`).

## Operations (8)

- `alltr` — `POST /alltr/certificate`: Allotment Letter
- `bknoc` — `POST /bknoc/certificate`: NOC For Banks
- `bpcer` — `POST /bpcer/certificate`: Building Plan
- `cfltr` — `POST /cfltr/certificate`: Confirmatory Letter
- `lcsag` — `POST /lcsag/certificate`: Lease cum Sale Agreement
- `pscer` — `POST /pscer/certificate`: Possession Certificate
- `psnoc` — `POST /psnoc/certificate`: NOC for New Power Supply
- `wtrbl` — `POST /wtrbl/certificate`: Water Bill/ Connection

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-kiadb-3.0.0-openapi/`.
