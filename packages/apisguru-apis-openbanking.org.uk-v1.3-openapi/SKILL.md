---
name: apisguru-apis-openbanking-org-uk-v1-3-openapi
description: Call the Open Data API API (version v1.3, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-openbanking.org.uk-v1.3-openapi. Use when a task mentions Open Data API or operations such as GET /atms, HEAD /atms, GET /branches.
---

# Open Data API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Open Data API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-openbanking.org.uk-v1.3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-openbanking.org.uk-v1.3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://developer.openbanking.org.uk/reference-implementation/open-banking/v1.3`.
4. Authentication: none declared in the OpenAPI document.

## Operations (12)

- `GET /atms`: Gets a list of all ATM objects.
- `HEAD /atms`: Gets header information on the current set of ATM data
- `GET /branches`: Gets a list of all Branch objects.
- `HEAD /branches`: Gets header information on the current set of Branch data
- `GET /business-current-accounts`: Gets a list of all Branch Current Account objects.
- `HEAD /business-current-accounts`: Gets header information on the current set of Business Current Account data
- `GET /commercial-credit-cards`: Gets a list of all Commerical Credit Card objects.
- `HEAD /commercial-credit-cards`: Gets header information on the current set of Commerical Credit Card data
- `GET /personal-current-accounts`: Gets a list of all Personal Current Account objects.
- `HEAD /personal-current-accounts`: Gets header information on the current set of Personal Current Account data
- `GET /unsecured-sme-loans`: Gets a list of all Unsercured SME Lending objects.
- `HEAD /unsecured-sme-loans`: Gets header information on the current set of Unsercured SME Lending data

## Verify

Run `bun test` inside `packages/apisguru-apis-openbanking.org.uk-v1.3-openapi/`.
