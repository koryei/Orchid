---
name: apisguru-apis-amazonaws-com-entitlement-marketplace-2017-0-74d27
description: Call the AWS Marketplace Entitlement Service API (version 2017-01-11, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-entitlement.marketplace-2017-01-11-openapi. Use when a task mentions AWS Marketplace Entitlement Service or operations such as GetEntitlements.
---

# AWS Marketplace Entitlement Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Marketplace Entitlement Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-entitlement.marketplace-2017-01-11-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-entitlement.marketplace-2017-01-11-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://entitlement.marketplace.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (1)

- `GetEntitlements` — `POST /#X-Amz-Target=AWSMPEntitlementService.GetEntitlements`: GetEntitlements retrieves entitlement values for a given product.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-entitlement.marketplace-2017-01-11-openapi/`.
