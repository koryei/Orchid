---
name: apisguru-apis-azure-com-security-complianceresults-2017-08-e7348
description: Call the Security Center API (version 2017-08-01, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-security-complianceresults-2017-08-01-swagger. Use when a task mentions Security Center or operations such as ComplianceResultsGet, ComplianceResultsList.
---

# Security Center

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Security Center API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-security-complianceresults-2017-08-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-security-complianceresults-2017-08-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (2)

- `ComplianceResultsGet` — `GET /{resourceId}/providers/Microsoft.Security/complianceResults/{complianceResultName}`: Security Compliance Result
- `ComplianceResultsList` — `GET /{scope}/providers/Microsoft.Security/complianceResults`: Security compliance results in the subscription

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-security-complianceresults-2017-08-01-swagger/`.
