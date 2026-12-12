---
name: apisguru-apis-ebay-com-sell-fulfillment-v1-20-0-openapi
description: Call the Fulfillment API API (version v1.20.0, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ebay.com-sell-fulfillment-v1.20.0-openapi. Use when a task mentions Fulfillment API or operations such as getOrders, getOrder, getShippingFulfillments.
---

# Fulfillment API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Fulfillment API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ebay.com-sell-fulfillment-v1.20.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ebay.com-sell-fulfillment-v1.20.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.ebay.com{basePath}`.
4. Authentication: OAuth 2.0 (`apiauth`).

## Operations (15)

- `getOrders` — `GET /order`: Use this call to search for and retrieve one or more orders based on their creation date, last…
- `getOrder` — `GET /order/{orderId}`: Use this call to retrieve the contents of an order based on its unique identifier, orderId .
- `getShippingFulfillments` — `GET /order/{orderId}/shipping_fulfillment`: Use this call to retrieve the contents of all fulfillments currently defined for a specified order…
- `createShippingFulfillment` — `POST /order/{orderId}/shipping_fulfillment`: When you group an order's line items into one or more packages, each package requires a…
- `getShippingFulfillment` — `GET /order/{orderId}/shipping_fulfillment/{fulfillmentId}`: Use this call to retrieve the contents of a fulfillment based on its unique identifier…
- `issueRefund` — `POST /order/{order_id}/issue_refund`: Issue Refund
- `getPaymentDispute` — `GET /payment_dispute/{payment_dispute_id}`: Get Payment Dispute Details
- `acceptPaymentDispute` — `POST /payment_dispute/{payment_dispute_id}/accept`: Accept Payment Dispute
- `getActivities` — `GET /payment_dispute/{payment_dispute_id}/activity`: Get Payment Dispute Activity
- `addEvidence` — `POST /payment_dispute/{payment_dispute_id}/add_evidence`: Add an Evidence File
- `contestPaymentDispute` — `POST /payment_dispute/{payment_dispute_id}/contest`: Contest Payment Dispute
- `fetchEvidenceContent` — `GET /payment_dispute/{payment_dispute_id}/fetch_evidence_content`: Get Payment Dispute Evidence File
- `updateEvidence` — `POST /payment_dispute/{payment_dispute_id}/update_evidence`: Update evidence
- `uploadEvidenceFile` — `POST /payment_dispute/{payment_dispute_id}/upload_evidence_file`: Upload an Evidence File
- `getPaymentDisputeSummaries` — `GET /payment_dispute_summary`: Search Payment Dispute by Filters

## Verify

Run `bun test` inside `packages/apisguru-apis-ebay.com-sell-fulfillment-v1.20.0-openapi/`.
