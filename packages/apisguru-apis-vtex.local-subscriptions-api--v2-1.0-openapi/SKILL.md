---
name: apisguru-apis-vtex-local-subscriptions-api-v2-1-0-openapi
description: Call the Subscriptions API (v2 - DEPRECATED) API (version 1.0, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-subscriptions-api--v2-1.0-openapi. Use when a task mentions Subscriptions API (v2 - DEPRECATED) or operations such as GetreportstatusbyID, Requestreportbydate, RequestreportbyStatus.
---

# Subscriptions API (v2 - DEPRECATED)

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Subscriptions API (v2 - DEPRECATED) API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-subscriptions-api--v2-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-subscriptions-api--v2-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (25 of 31 shown)

- `GetreportstatusbyID` — `GET /report/reportStatus/{reportId}`: Get report status by ID
- `Requestreportbydate` — `GET /report/subscriptionsByDate`: Retrieve Subscription report by date
- `RequestreportbyStatus` — `GET /report/subscriptionsByStatus`: Retrieve Subscription report by Status
- `Requestreportbyorderdate` — `GET /report/subscriptionsOrderByDate`: Retrieve Subscription report by order date
- `Requestreportbyschedule` — `GET /report/subscriptionsScheduled`: Retrieve Subscription report by schedule
- `Requestreportbyupdate` — `GET /report/subscriptionsUpdated`: Request report by update
- `GetSettings` — `GET /settings`: Get Subscriptions Settings
- `EditSettings` — `POST /settings`: Edit Subscriptions settings
- `Getsubscriptionstocustomer` — `GET /subscriptions`: Retrieve customer's subscriptions
- `GetAllsubscriptiongroup` — `GET /subscriptions-group`: List All subscription groups
- `Getsubscriptiongrouplist` — `GET /subscriptions-group/list`: Get subscription group list
- `GetNextpurchase` — `GET /subscriptions-group/nextPurchase/{dateStr}`: Get Next purchase
- `GetSimulatebysubscription-group` — `GET /subscriptions-group/simulate/{groupId}`: Get Simulation by subscription-group
- `GetSubscriptionbygroupId` — `GET /subscriptions-group/{groupId}`: Get Subscription by groupId
- `UpdateSubscriptionbygroupId` — `PATCH /subscriptions-group/{groupId}`: Update Subscription by groupId
- `Additemsubscription-groupId` — `POST /subscriptions-group/{groupId}/additem`: Add Subscription item by groupId
- `GetaddressesbygroupId` — `GET /subscriptions-group/{groupId}/addresses`: Get addresses by groupId
- `InsertAddressesbygroupId` — `POST /subscriptions-group/{groupId}/addresses`: Insert Addresses by groupId
- `CancelSubscriptionbygroupId` — `PATCH /subscriptions-group/{groupId}/cancel`: Cancel Subscription by groupId
- `GetConfigsubscriptionsgroup` — `GET /subscriptions-group/{groupId}/config`: List Subscription group's Configuration
- `GetConversationMessagebygroupId` — `GET /subscriptions-group/{groupId}/conversation-message`: Get Conversation Message by groupId
- `GetfrequencyoptionsbygroupId` — `GET /subscriptions-group/{groupId}/frequency-options`: Get frequency options by groupId
- `GetpaymentSystembygroupId` — `GET /subscriptions-group/{groupId}/payment-systems`: Get payment System by groupId
- `GetwillcreatebygroupId` — `GET /subscriptions-group/{groupId}/will-create`: List 'Will create' by groupId
- `RetrysubscriptionbygroupId` — `POST /subscriptions-group/{groupid}/instances/{instanceId}/retry`: Retry subscription by groupId

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-subscriptions-api--v2-1.0-openapi/`.
