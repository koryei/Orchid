---
name: apisguru-apis-postmarkapp-com-server-1-0-0-swagger
description: Call the Postmark API API (version 1.0.0, 43 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-postmarkapp.com-server-1.0.0-swagger. Use when a task mentions Postmark API or operations such as getBounces, getSingleBounce, activateBounce.
---

# Postmark API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Postmark API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-postmarkapp.com-server-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-postmarkapp.com-server-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//api.postmarkapp.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 43 shown)

- `getBounces` — `GET /bounces`: Get bounces
- `getSingleBounce` — `GET /bounces/{bounceid}`: Get a single bounce
- `activateBounce` — `PUT /bounces/{bounceid}/activate`: Activate a bounce
- `GET /bounces/{bounceid}/dump`: Get bounce dump
- `getDeliveryStats` — `GET /deliverystats`: Get delivery stats
- `sendEmail` — `POST /email`: Send a single email
- `sendEmailBatch` — `POST /email/batch`: Send a batch of emails
- `sendEmailBatchWithTemplates` — `POST /email/batchWithTemplates`: Send a batch of email using templates.
- `sendEmailWithTemplate` — `POST /email/withTemplate`: Send an email using a Template
- `searchInboundMessages` — `GET /messages/inbound`: Inbound message search
- `bypassRulesForInboundMessage` — `PUT /messages/inbound/{messageid}/bypass`: Bypass rules for a blocked inbound message
- `getInboundMessageDetails` — `GET /messages/inbound/{messageid}/details`: Inbound message details
- `retryInboundMessageProcessing` — `PUT /messages/inbound/{messageid}/retry`: Retry a failed inbound message for processing
- `searchOutboundMessages` — `GET /messages/outbound`: Outbound message search
- `searchClicksForOutboundMessages` — `GET /messages/outbound/clicks`: Clicks for a all messages
- `getClicksForSingleOutboundMessage` — `GET /messages/outbound/clicks/{messageid}`: Retrieve Message Clicks
- `searchOpensForOutboundMessages` — `GET /messages/outbound/opens`: Opens for all messages
- `getOpensForSingleOutboundMessage` — `GET /messages/outbound/opens/{messageid}`: Retrieve Message Opens
- `getOutboundMessageDetails` — `GET /messages/outbound/{messageid}/details`: Outbound message details
- `getOutboundMessageDump` — `GET /messages/outbound/{messageid}/dump`: Outbound message dump
- `getCurrentServerConfiguration` — `GET /server`: Get Server Configuration
- `editCurrentServerConfiguration` — `PUT /server`: Edit Server Configuration
- `getOutboundOverviewStatistics` — `GET /stats/outbound`: Get outbound overview
- `getBounceCounts` — `GET /stats/outbound/bounces`: Get bounce counts
- `getOutboundClickCounts` — `GET /stats/outbound/clicks`: Get click counts

## Verify

Run `bun test` inside `packages/apisguru-apis-postmarkapp.com-server-1.0.0-swagger/`.
