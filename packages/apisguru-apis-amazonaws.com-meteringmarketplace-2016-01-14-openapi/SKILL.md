---
name: apisguru-apis-amazonaws-com-meteringmarketplace-2016-01-14-db331
description: Call the AWSMarketplace Metering API (version 2016-01-14, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-meteringmarketplace-2016-01-14-openapi. Use when a task mentions AWSMarketplace Metering or operations such as BatchMeterUsage, MeterUsage, RegisterUsage.
---

# AWSMarketplace Metering

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWSMarketplace Metering API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-meteringmarketplace-2016-01-14-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-meteringmarketplace-2016-01-14-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://metering.marketplace.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (4)

- `BatchMeterUsage` — `POST /#X-Amz-Target=AWSMPMeteringService.BatchMeterUsage`: BatchMeterUsage is called from a SaaS application listed on AWS Marketplace to post metering…
- `MeterUsage` — `POST /#X-Amz-Target=AWSMPMeteringService.MeterUsage`: API to emit metering records.
- `RegisterUsage` — `POST /#X-Amz-Target=AWSMPMeteringService.RegisterUsage`: Paid container software products sold through AWS Marketplace must integrate with the AWS…
- `ResolveCustomer` — `POST /#X-Amz-Target=AWSMPMeteringService.ResolveCustomer`: ResolveCustomer is called by a SaaS application during the registration process.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-meteringmarketplace-2016-01-14-openapi/`.
