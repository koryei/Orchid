---
name: apisguru-apis-va-gov-forms-0-0-0-openapi
description: Call the VA Forms API (version 0.0.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-va.gov-forms-0.0.0-openapi. Use when a task mentions VA Forms or operations such as findForms, findFormByFormName.
---

# VA Forms

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the VA Forms API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-va.gov-forms-0.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-va.gov-forms-0.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://sandbox-api.va.gov/services/vaforms/{version}`.
4. Authentication: API key (`apikey`).

## Operations (2)

- `findForms` — `GET /forms`: Returns all VA Forms and their last revision date
- `findFormByFormName` — `GET /forms/{form_name}`: Find form by form name

## Verify

Run `bun test` inside `packages/apisguru-apis-va.gov-forms-0.0.0-openapi/`.
