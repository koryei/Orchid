---
name: apisguru-apis-apisetu-gov-in-dgft-3-0-0-openapi
description: Call the Importer-Exporter Details API API (version 3.0.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-dgft-3.0.0-openapi. Use when a task mentions Importer-Exporter Details API or operations such as Importer-Exporter Code Verification API.
---

# Importer-Exporter Details API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Importer-Exporter Details API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-dgft-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-dgft-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apisetu.gov.in/dgft`.
4. Authentication: API key (`apikey`), API key (`clientId`).

## Operations (1)

- `Importer-Exporter Code Verification API` — `GET /v1/iec/{iec}`: Importer-Exporter Code (IEC) Verification API.

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-dgft-3.0.0-openapi/`.
