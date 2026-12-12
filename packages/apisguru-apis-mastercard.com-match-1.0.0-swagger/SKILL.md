---
name: apisguru-apis-mastercard-com-match-1-0-0-swagger
description: Call the MATCH API API (version 1.0.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mastercard.com-match-1.0.0-swagger. Use when a task mentions MATCH API or operations such as POST /fraud/merchant/v3/add-merchant, POST /fraud/merchant/v3/common/contact-details, POST /fraud/merchant/v3/retro/retro-inquiry-details.
---

# MATCH API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MATCH API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mastercard.com-match-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mastercard.com-match-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.mastercard.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (6)

- `POST /fraud/merchant/v3/add-merchant`: Used by Acquirers to add a terminated a merchant in the MATCH system. Merchant information, and up…
- `POST /fraud/merchant/v3/common/contact-details`: Returns the contact information for the acquirer id requested. When MATCH returns a possible…
- `POST /fraud/merchant/v3/retro/retro-inquiry-details`: Returns detailed information about Merchants, URLs and up to five principal owners, that have been…
- `POST /fraud/merchant/v3/retro/retro-list`: Returns the summary of Retro matches for the given Acquirer Id. This resource will return the…
- `POST /fraud/merchant/v3/termination-inquiry`: Returns information on merchants that have been terminated and merchants that have inquired upon…
- `GET /fraud/merchant/v3/termination-inquiry/{IRN}`: Returns information about Merchants, URLs and up to five principal owners, that have been…

## Verify

Run `bun test` inside `packages/apisguru-apis-mastercard.com-match-1.0.0-swagger/`.
