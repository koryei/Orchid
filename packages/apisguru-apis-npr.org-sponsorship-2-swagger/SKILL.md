---
name: apisguru-apis-npr-org-sponsorship-2-swagger
description: Call the NPR Sponsorship Service API (version 2, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-npr.org-sponsorship-2-swagger. Use when a task mentions NPR Sponsorship Service or operations such as getAds, receiveAdTracking.
---

# NPR Sponsorship Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NPR Sponsorship Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-npr.org-sponsorship-2-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-npr.org-sponsorship-2-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://sponsorship.api.npr.org`.
4. Authentication: OAuth 2.0 (`oauth2`).

## Operations (2)

- `getAds` — `GET /v2/ads`: Request VAST sponsorship units
- `receiveAdTracking` — `POST /v2/ads`: Record tracking data for VAST sponsorship units

## Verify

Run `bun test` inside `packages/apisguru-apis-npr.org-sponsorship-2-swagger/`.
