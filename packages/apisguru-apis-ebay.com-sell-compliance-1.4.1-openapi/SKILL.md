---
name: apisguru-apis-ebay-com-sell-compliance-1-4-1-openapi
description: Call the Compliance API API (version 1.4.1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ebay.com-sell-compliance-1.4.1-openapi. Use when a task mentions Compliance API or operations such as getListingViolations, getListingViolationsSummary, suppressViolation.
---

# Compliance API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Compliance API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ebay.com-sell-compliance-1.4.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ebay.com-sell-compliance-1.4.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.ebay.com{basePath}`.
4. Authentication: OAuth 2.0 (`apiauth`).

## Operations (3)

- `getListingViolations` — `GET /listing_violation`: This call returns specific listing violations for the supported listing compliance types.
- `getListingViolationsSummary` — `GET /listing_violation_summary`: This call returns listing violation counts for a seller.
- `suppressViolation` — `POST /suppress_listing_violation`: This call suppresses a listing violation for a specific listing.

## Verify

Run `bun test` inside `packages/apisguru-apis-ebay.com-sell-compliance-1.4.1-openapi/`.
