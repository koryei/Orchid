---
name: apisguru-apis-adyen-com-disputeservice-v30-30-openapi
description: Call the Disputes API API (version 30, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-adyen.com-disputeservice-v30-30-openapi. Use when a task mentions Disputes API or operations such as post-acceptDispute, post-defendDispute, post-deleteDisputeDefenseDocument.
---

# Disputes API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Disputes API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-adyen.com-disputeservice-v30-30-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-adyen.com-disputeservice-v30-30-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://ca-test.adyen.com/ca/services/DisputeService/v30`.
4. Authentication: API key (`ApiKeyAuth`), HTTP Basic (`BasicAuth`).

## Operations (5)

- `post-acceptDispute` — `POST /acceptDispute`: Accept a dispute
- `post-defendDispute` — `POST /defendDispute`: Defend a dispute
- `post-deleteDisputeDefenseDocument` — `POST /deleteDisputeDefenseDocument`: Delete a defense document
- `post-retrieveApplicableDefenseReasons` — `POST /retrieveApplicableDefenseReasons`: Get applicable defense reasons
- `post-supplyDefenseDocument` — `POST /supplyDefenseDocument`: Supply a defense document

## Verify

Run `bun test` inside `packages/apisguru-apis-adyen.com-disputeservice-v30-30-openapi/`.
