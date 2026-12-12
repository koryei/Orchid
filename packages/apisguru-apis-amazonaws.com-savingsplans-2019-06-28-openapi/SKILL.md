---
name: apisguru-apis-amazonaws-com-savingsplans-2019-06-28-openapi
description: Call the AWS Savings Plans API (version 2019-06-28, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-savingsplans-2019-06-28-openapi. Use when a task mentions AWS Savings Plans or operations such as CreateSavingsPlan, DeleteQueuedSavingsPlan, DescribeSavingsPlanRates.
---

# AWS Savings Plans

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Savings Plans API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-savingsplans-2019-06-28-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-savingsplans-2019-06-28-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://savingsplans.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (9)

- `CreateSavingsPlan` — `POST /CreateSavingsPlan`: Creates a Savings Plan.
- `DeleteQueuedSavingsPlan` — `POST /DeleteQueuedSavingsPlan`: Deletes the queued purchase for the specified Savings Plan.
- `DescribeSavingsPlanRates` — `POST /DescribeSavingsPlanRates`: Describes the specified Savings Plans rates.
- `DescribeSavingsPlans` — `POST /DescribeSavingsPlans`: Describes the specified Savings Plans.
- `DescribeSavingsPlansOfferingRates` — `POST /DescribeSavingsPlansOfferingRates`: Describes the specified Savings Plans offering rates.
- `DescribeSavingsPlansOfferings` — `POST /DescribeSavingsPlansOfferings`: Describes the specified Savings Plans offerings.
- `ListTagsForResource` — `POST /ListTagsForResource`: Lists the tags for the specified resource.
- `TagResource` — `POST /TagResource`: Adds the specified tags to the specified resource.
- `UntagResource` — `POST /UntagResource`: Removes the specified tags from the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-savingsplans-2019-06-28-openapi/`.
