---
name: apisguru-apis-azure-com-azsadmin-acquiredplan-2015-11-01-swagger
description: Call the SubscriptionsManagementClient API (version 2015-11-01, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-acquiredplan-2015-11-01-swagger. Use when a task mentions SubscriptionsManagementClient or operations such as AcquiredPlansList, AcquiredPlansGet, AcquiredPlansCreate.
---

# SubscriptionsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SubscriptionsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-acquiredplan-2015-11-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-acquiredplan-2015-11-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adminmanagement.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `AcquiredPlansList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/subscriptions/{targetSubscriptionId}/acquiredPlans`: Get a collection of all acquired plans that subscription has access to.
- `AcquiredPlansGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/subscriptions/{targetSubscriptionId}/acquiredPlans/{planAcquisitionId}`: Gets the specified plan acquired by a subscription consuming the offer.
- `AcquiredPlansCreate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/subscriptions/{targetSubscriptionId}/acquiredPlans/{planAcquisitionId}`: Creates an acquired plan.
- `AcquiredPlansDelete` — `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/subscriptions/{targetSubscriptionId}/acquiredPlans/{planAcquisitionId}`: Deletes an acquired plan.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-acquiredplan-2015-11-01-swagger/`.
