---
name: apisguru-apis-amazonaws-com-connect-contact-lens-2020-08-2-e68a2
description: Call the Amazon Connect Contact Lens API (version 2020-08-21, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-connect-contact-lens-2020-08-21-openapi. Use when a task mentions Amazon Connect Contact Lens or operations such as ListRealtimeContactAnalysisSegments.
---

# Amazon Connect Contact Lens

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Connect Contact Lens API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-connect-contact-lens-2020-08-21-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-connect-contact-lens-2020-08-21-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://contact-lens.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (1)

- `ListRealtimeContactAnalysisSegments` — `POST /realtime-contact-analysis/analysis-segments`: Provides a list of analysis segments for a real-time analysis session.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-connect-contact-lens-2020-08-21-openapi/`.
